import type { FastifyBaseLogger } from 'fastify';
import type { RunStatus, ToolCallDto } from '@mcp-ai/shared';
import type { Message, Run, ToolExecution } from '../../generated/prisma/client.js';
import type { EventBus } from '../events/event-bus.js';
import type { ExecutionService } from '../executions/execution.service.js';
import type { ToolCatalogService } from '../tools/tool-catalog.service.js';
import { toMessageDto, toRunDto } from '../conversations/conversation.mapper.js';
import type { MessageRepository } from '../conversations/message.repository.js';
import type { RunRepository } from '../conversations/run.repository.js';
import { isAbortError, type LlmToolCall } from '../llm/llm.client.js';
import type { ResolvedLlm } from '../llm/llm-registry.js';
import { buildChatMessages } from './message-builder.js';
import { buildSystemPrompt } from './system-prompt.js';
import { bindTools, type ToolBinding } from './tool-binding.js';

const MAX_STEPS = 8;
const PERSIST_INTERVAL_MS = 1_500;

export interface AgentRunnerDeps {
  catalog: ToolCatalogService;
  executions: ExecutionService;
  messages: MessageRepository;
  runs: RunRepository;
  events: EventBus;
  logger: FastifyBaseLogger;
}

interface RunContext {
  run: Run;
  llm: ResolvedLlm;
  userId: string;
  conversationId: string;
  signal: AbortSignal;
}

function parseArguments(raw: string): Record<string, unknown> | null {
  if (!raw.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export class AgentRunner {
  private readonly deps: AgentRunnerDeps;

  constructor(deps: AgentRunnerDeps) {
    this.deps = deps;
  }

  async execute(context: RunContext): Promise<void> {
    let run = context.run;
    try {
      for (let step = 0; step < MAX_STEPS; step += 1) {
        const bindings = bindTools(await this.deps.catalog.catalog(context.userId));
        const assistant = await this.generate(context, bindings);
        if (assistant.toolCalls.length === 0) {
          run = await this.setStatus(run, 'completed');
          return;
        }
        for (const call of assistant.toolCalls) {
          if (context.signal.aborted) break;
          run = await this.handleToolCall(context, run, bindings, call);
        }
        if (context.signal.aborted) {
          throw new DOMException('Run cancelled', 'AbortError');
        }
      }
      await this.createAssistantNote(
        context,
        'I stopped after reaching the maximum number of tool steps for one request.',
      );
      run = await this.setStatus(run, 'completed');
    } catch (error) {
      if (context.signal.aborted || isAbortError(error)) {
        await this.setStatus(run, 'cancelled', 'Cancelled by user');
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      this.deps.logger.error({ err: error, runId: run.id }, 'Agent run failed');
      await this.setStatus(run, 'failed', message);
    }
  }

  private async generate(context: RunContext, bindings: Map<string, ToolBinding>) {
    const history = await this.deps.messages.listByConversation(context.conversationId);
    let message = await this.deps.messages.create({
      conversationId: context.conversationId,
      runId: context.run.id,
      role: 'assistant',
      status: 'streaming',
    });
    this.publishMessage(context.userId, message, 'message.created');

    let content = '';
    let lastPersist = Date.now();

    try {
      const completion = await context.llm.client.streamChat({
        model: context.llm.model,
        messages: buildChatMessages(
          buildSystemPrompt(bindings),
          history.map(toMessageDto),
        ),
        tools: [...bindings.values()].map((binding) => binding.definition),
        signal: context.signal,
        onDelta: (delta) => {
          content += delta;
          this.deps.events.publish(context.userId, {
            type: 'message.delta',
            conversationId: context.conversationId,
            messageId: message.id,
            delta,
          });
          if (Date.now() - lastPersist > PERSIST_INTERVAL_MS) {
            lastPersist = Date.now();
            this.deps.messages
              .update(message.id, { content })
              .catch((error: unknown) =>
                this.deps.logger.warn({ err: error }, 'Could not save a partial answer'),
              );
          }
        },
      });

      const toolCalls = completion.toolCalls.map((call) =>
        this.toToolCallDto(call, bindings),
      );
      message = await this.deps.messages.update(message.id, {
        content: completion.content,
        toolCalls,
        status: 'complete',
      });
      this.publishMessage(context.userId, message, 'message.updated');
      return { message, toolCalls };
    } catch (error) {
      message = await this.deps.messages.update(message.id, {
        content,
        status: context.signal.aborted ? 'interrupted' : 'error',
      });
      this.publishMessage(context.userId, message, 'message.updated');
      throw error;
    }
  }

  private async handleToolCall(
    context: RunContext,
    run: Run,
    bindings: Map<string, ToolBinding>,
    call: ToolCallDto,
  ): Promise<Run> {
    const binding = bindings.get(call.llmName);
    const args = parseArguments(call.arguments);

    if (!binding) {
      await this.createToolMessage(
        context,
        call.id,
        `Error: tool "${call.llmName}" does not exist. Use only the provided tools.`,
      );
      return run;
    }
    if (!args) {
      await this.createToolMessage(
        context,
        call.id,
        'Error: tool arguments must be a valid JSON object. Fix the arguments and try again.',
      );
      return run;
    }

    const policy = (await this.deps.catalog.catalog(context.userId)).find(
      (entry) =>
        entry.serverId === binding.serverId && entry.tool.name === binding.toolName,
    )?.policy;
    const requireApproval = policy !== 'trusted';

    let current = requireApproval
      ? await this.setStatus(run, 'awaiting_approval')
      : run;
    const execution = await this.deps.executions.run({
      userId: context.userId,
      serverId: binding.serverId,
      serverName: binding.serverName,
      toolName: binding.toolName,
      arguments: args,
      source: 'agent',
      requireApproval,
      runId: context.run.id,
      conversationId: context.conversationId,
      toolCallId: call.id,
      signal: context.signal,
    });
    if (current.status !== 'running') {
      current = await this.setStatus(current, 'running');
    }
    await this.createToolMessage(context, call.id, this.describeResult(execution));
    return current;
  }

  private describeResult(execution: ToolExecution) {
    switch (execution.status) {
      case 'succeeded':
        return this.deps.executions.resultText(execution) || '(empty result)';
      case 'rejected':
        return 'The user rejected this tool call. Do not call it again; continue without it.';
      case 'cancelled':
        return 'The tool call was cancelled by the user.';
      default:
        return `Tool failed: ${execution.error ?? 'unknown error'}`;
    }
  }

  private toToolCallDto(
    call: LlmToolCall,
    bindings: Map<string, ToolBinding>,
  ): ToolCallDto {
    const binding = bindings.get(call.name);
    return {
      id: call.id,
      llmName: call.name,
      serverId: binding?.serverId ?? null,
      serverName: binding?.serverName ?? null,
      toolName: binding?.toolName ?? call.name,
      arguments: call.arguments,
    };
  }

  private async createToolMessage(
    context: RunContext,
    toolCallId: string,
    content: string,
  ) {
    const message = await this.deps.messages.create({
      conversationId: context.conversationId,
      runId: context.run.id,
      role: 'tool',
      toolCallId,
      content,
    });
    this.publishMessage(context.userId, message, 'message.created');
  }

  private async createAssistantNote(context: RunContext, content: string) {
    const message = await this.deps.messages.create({
      conversationId: context.conversationId,
      runId: context.run.id,
      role: 'assistant',
      content,
    });
    this.publishMessage(context.userId, message, 'message.created');
  }

  private async setStatus(run: Run, status: RunStatus, error?: string) {
    const terminal = status !== 'running' && status !== 'awaiting_approval';
    const updated = await this.deps.runs.update(run.id, {
      status,
      error: error ?? null,
      ...(terminal ? { finishedAt: new Date() } : {}),
    });
    this.deps.events.publish(updated.userId, {
      type: 'run.updated',
      run: toRunDto(updated),
    });
    return updated;
  }

  private publishMessage(
    userId: string,
    message: Message,
    type: 'message.created' | 'message.updated',
  ) {
    this.deps.events.publish(userId, { type, message: toMessageDto(message) });
  }
}
