import type { FastifyBaseLogger } from 'fastify';
import {
  ACTIVE_RUN_STATUSES,
  ErrorCode,
  type LlmSelection,
  type SendMessageResponse,
} from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { EventBus } from '../events/event-bus.js';
import type { ExecutionService } from '../executions/execution.service.js';
import { toMessageDto, toRunDto } from '../conversations/conversation.mapper.js';
import type {
  ConversationRunControl,
  ConversationService,
} from '../conversations/conversation.service.js';
import type { MessageRepository } from '../conversations/message.repository.js';
import type { RunRepository } from '../conversations/run.repository.js';
import type { LlmRegistry, ResolvedLlm } from '../llm/llm-registry.js';
import type { AgentRunner } from './agent-runner.js';

interface RunServiceDeps {
  runner: AgentRunner;
  llm: LlmRegistry;
  conversations: ConversationService;
  messages: MessageRepository;
  runs: RunRepository;
  executions: ExecutionService;
  events: EventBus;
  logger: FastifyBaseLogger;
}

interface ActiveRun {
  conversationId: string;
  controller: AbortController;
  finished: Promise<void>;
}

export class RunService implements ConversationRunControl {
  private readonly deps: RunServiceDeps;
  private readonly active = new Map<string, ActiveRun>();

  constructor(deps: RunServiceDeps) {
    this.deps = deps;
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    content: string,
    selection?: LlmSelection,
  ): Promise<SendMessageResponse> {
    const llm = this.deps.llm.resolve(selection);
    await this.deps.conversations.findOwned(userId, conversationId);
    await this.assertIdle(conversationId);
    const isFirst =
      (await this.deps.messages.countUserMessages(conversationId)) === 0;

    const message = await this.deps.messages.create({
      conversationId,
      role: 'user',
      content,
    });
    const messageDto = toMessageDto(message);
    this.deps.events.publish(userId, { type: 'message.created', message: messageDto });
    await this.deps.conversations.touch(
      userId,
      conversationId,
      isFirst ? content : undefined,
    );

    const run = await this.start(userId, conversationId, llm);
    await this.deps.messages.update(message.id, { runId: run.id });
    return { message: { ...messageDto, runId: run.id }, run };
  }

  async retry(userId: string, runId: string, selection?: LlmSelection) {
    const llm = this.deps.llm.resolve(selection);
    const previous = await this.findOwned(userId, runId);
    if (ACTIVE_RUN_STATUSES.includes(previous.status as never)) {
      throw new AppError(409, ErrorCode.Conflict, 'This run is still active');
    }
    await this.assertIdle(previous.conversationId);
    return this.start(userId, previous.conversationId, llm);
  }

  async cancel(userId: string, runId: string) {
    const run = await this.findOwned(userId, runId);
    const active = this.active.get(runId);
    if (!active) {
      throw new AppError(409, ErrorCode.Conflict, 'This run is not active');
    }
    active.controller.abort();
    return toRunDto(run);
  }

  async cancelConversationRuns(conversationId: string) {
    const runs = [...this.active.values()].filter(
      (active) => active.conversationId === conversationId,
    );
    runs.forEach((active) => active.controller.abort());
    await Promise.all(runs.map((active) => active.finished));
  }

  cancelAll() {
    this.active.forEach((active) => active.controller.abort());
  }

  async recoverInterrupted() {
    const [runs, messages] = await Promise.all([
      this.deps.runs.markInterrupted(ACTIVE_RUN_STATUSES),
      this.deps.messages.markInterrupted(),
    ]);
    await this.deps.executions.recoverInterrupted();
    if (runs + messages > 0) {
      this.deps.logger.warn({ runs, messages }, 'Recovered interrupted runs');
    }
  }

  private async start(userId: string, conversationId: string, llm: ResolvedLlm) {
    const run = await this.deps.runs.create({
      conversationId,
      userId,
      status: 'running',
      model: llm.model,
    });
    const controller = new AbortController();
    const dto = toRunDto(run);
    this.deps.events.publish(userId, { type: 'run.updated', run: dto });

    const finished = this.deps.runner
      .execute({ run, llm, userId, conversationId, signal: controller.signal })
      .catch((error: unknown) => {
        this.deps.logger.error({ err: error, runId: run.id }, 'Agent run crashed');
      })
      .finally(() => {
        this.active.delete(run.id);
        void this.deps.conversations
          .touch(userId, conversationId)
          .catch(() => undefined);
      });
    this.active.set(run.id, { conversationId, controller, finished });

    return dto;
  }

  private async assertIdle(conversationId: string) {
    const running = await this.deps.runs.findActiveByConversation(
      conversationId,
      ACTIVE_RUN_STATUSES,
    );
    if (running) {
      throw new AppError(
        409,
        ErrorCode.Conflict,
        'The assistant is still working on this conversation. Wait or cancel the current run.',
      );
    }
  }

  private async findOwned(userId: string, runId: string) {
    const run = await this.deps.runs.findOwned(userId, runId);
    if (!run) throw AppError.notFound('Run not found');
    return run;
  }
}
