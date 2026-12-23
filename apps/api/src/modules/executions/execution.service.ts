import type { FastifyBaseLogger } from 'fastify';
import {
  ACTIVE_EXECUTION_STATUSES,
  ErrorCode,
  type ExecutionProgress,
  type ExecutionSource,
  type ToolExecutionDto,
  type ToolResult,
} from '@mcp-ai/shared';
import type { Prisma, ToolExecution } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { EventBus } from '../events/event-bus.js';
import type { McpConnectionManager } from '../mcp/connection-manager.js';
import type { PermissionRepository } from '../tools/permission.repository.js';
import type { ToolCatalogService } from '../tools/tool-catalog.service.js';
import { ApprovalRegistry } from './approval-registry.js';
import { resultToText, toExecutionDto } from './execution.mapper.js';
import type { ExecutionRepository } from './execution.repository.js';

const TOOL_TIMEOUT_MS = 120_000;
const MAX_TOTAL_TIMEOUT_MS = 10 * 60_000;
const PROGRESS_THROTTLE_MS = 250;

export interface RunToolParams {
  userId: string;
  serverId: string;
  serverName: string;
  toolName: string;
  arguments: Record<string, unknown>;
  source: ExecutionSource;
  requireApproval: boolean;
  runId?: string | null;
  conversationId?: string | null;
  toolCallId?: string | null;
  signal?: AbortSignal;
  attempt?: number;
  retryOfId?: string | null;
}

interface ExecutionServiceDeps {
  repository: ExecutionRepository;
  connections: McpConnectionManager;
  catalog: ToolCatalogService;
  permissions: PermissionRepository;
  events: EventBus;
  logger: FastifyBaseLogger;
}

export class ExecutionService {
  private readonly deps: ExecutionServiceDeps;
  private readonly approvals = new ApprovalRegistry();
  private readonly controllers = new Map<string, AbortController>();
  private readonly progress = new Map<string, ExecutionProgress>();
  private readonly lastProgressPublish = new Map<string, number>();

  constructor(deps: ExecutionServiceDeps) {
    this.deps = deps;
  }

  async run(params: RunToolParams): Promise<ToolExecution> {
    const record = await this.createRecord(params);
    return this.process(record, params.signal);
  }

  async startManual(
    userId: string,
    serverId: string,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<ToolExecutionDto> {
    const { server } = await this.deps.catalog.findTool(userId, serverId, toolName);
    const record = await this.createRecord({
      userId,
      serverId,
      serverName: server.name,
      toolName,
      arguments: args,
      source: 'manual',
      requireApproval: false,
    });
    void this.process(record);
    return toExecutionDto(record);
  }

  async approve(userId: string, id: string, trust: boolean) {
    const execution = await this.findPending(userId, id);
    if (trust && execution.serverId) {
      await this.deps.permissions.setPolicy(
        userId,
        execution.serverId,
        execution.toolName,
        'trusted',
      );
    }
    this.approvals.resolve(id, 'approved');
    return toExecutionDto(execution);
  }

  async reject(userId: string, id: string) {
    const execution = await this.findPending(userId, id);
    this.approvals.resolve(id, 'rejected');
    return toExecutionDto(execution);
  }

  async cancel(userId: string, id: string) {
    const execution = await this.findOwned(userId, id);
    const controller = this.controllers.get(id);
    if (!controller) {
      throw new AppError(409, ErrorCode.Conflict, 'This execution is not running');
    }
    controller.abort();
    return toExecutionDto(execution, this.progress.get(id) ?? null);
  }

  async retry(userId: string, id: string): Promise<ToolExecutionDto> {
    const previous = await this.findOwned(userId, id);
    if (ACTIVE_EXECUTION_STATUSES.includes(previous.status as never)) {
      throw new AppError(409, ErrorCode.Conflict, 'This execution is still active');
    }
    if (!previous.serverId) {
      throw AppError.badRequest('The MCP server of this execution was removed');
    }
    await this.deps.catalog.findTool(userId, previous.serverId, previous.toolName);
    const record = await this.createRecord({
      userId,
      serverId: previous.serverId,
      serverName: previous.serverName,
      toolName: previous.toolName,
      arguments: (previous.arguments ?? {}) as Record<string, unknown>,
      source: previous.source as ExecutionSource,
      runId: previous.runId,
      conversationId: previous.conversationId,
      toolCallId: previous.toolCallId,
      attempt: previous.attempt + 1,
      retryOfId: previous.id,
      requireApproval: false,
    });
    void this.process(record);
    return toExecutionDto(record);
  }

  async listForConversation(conversationId: string) {
    const rows = await this.deps.repository.listForConversation(conversationId);
    return rows.map((row) => toExecutionDto(row, this.progress.get(row.id) ?? null));
  }

  async listRecentManual(userId: string) {
    const rows = await this.deps.repository.listRecentManual(userId);
    return rows.map((row) => toExecutionDto(row, this.progress.get(row.id) ?? null));
  }

  async recoverInterrupted() {
    const count = await this.deps.repository.markInterrupted(
      ACTIVE_EXECUTION_STATUSES,
    );
    if (count > 0) {
      this.deps.logger.warn({ count }, 'Marked interrupted tool executions');
    }
  }

  resultText(execution: ToolExecution) {
    return resultToText(toExecutionDto(execution).result);
  }

  private createRecord(params: RunToolParams) {
    return this.deps.repository.create({
      userId: params.userId,
      serverId: params.serverId,
      serverName: params.serverName,
      toolName: params.toolName,
      arguments: params.arguments as Prisma.InputJsonValue,
      status: params.requireApproval ? 'pending_approval' : 'running',
      approval: params.requireApproval
        ? 'pending'
        : params.source === 'agent' && !params.retryOfId
          ? 'trusted'
          : null,
      source: params.source,
      runId: params.runId ?? null,
      conversationId: params.conversationId ?? null,
      toolCallId: params.toolCallId ?? null,
      attempt: params.attempt ?? 1,
      retryOfId: params.retryOfId ?? null,
    });
  }

  private async process(
    record: ToolExecution,
    parentSignal?: AbortSignal,
  ): Promise<ToolExecution> {
    const controller = new AbortController();
    const abortFromParent = () => controller.abort();
    parentSignal?.addEventListener('abort', abortFromParent, { once: true });
    if (parentSignal?.aborted) controller.abort();
    this.controllers.set(record.id, controller);
    let current = record;

    try {
      if (current.status === 'pending_approval') {
        this.publish(current);
        const decision = await this.approvals.wait(current.id, controller.signal);
        if (decision !== 'approved') {
          return await this.finish(current, {
            status: decision === 'rejected' ? 'rejected' : 'cancelled',
            approval: decision === 'rejected' ? 'rejected' : 'pending',
            decidedAt: decision === 'rejected' ? new Date() : null,
            error:
              decision === 'rejected'
                ? 'Rejected by user'
                : 'Cancelled before approval',
          });
        }
      }

      const startedAt = new Date();
      current = await this.deps.repository.update(current.id, {
        status: 'running',
        startedAt,
        ...(current.status === 'pending_approval'
          ? { approval: 'approved', decidedAt: startedAt }
          : {}),
      });
      this.publish(current);

      const client = this.deps.connections.getClient(current.serverId ?? '');
      const response = await client.callTool(
        {
          name: current.toolName,
          arguments: (current.arguments ?? {}) as Record<string, unknown>,
        },
        undefined,
        {
          signal: controller.signal,
          timeout: TOOL_TIMEOUT_MS,
          maxTotalTimeout: MAX_TOTAL_TIMEOUT_MS,
          resetTimeoutOnProgress: true,
          onprogress: (progress) =>
            this.reportProgress(current, {
              progress: progress.progress,
              total: progress.total ?? null,
              message: progress.message ?? null,
            }),
        },
      );

      const result: ToolResult = {
        content: (response.content ?? []) as ToolResult['content'],
        structuredContent: response.structuredContent,
        isError: Boolean(response.isError),
      };
      return await this.finish(current, {
        status: result.isError ? 'failed' : 'succeeded',
        result: result as Prisma.InputJsonValue,
        error: result.isError
          ? resultToText(result, 500) || 'Tool returned an error'
          : null,
      });
    } catch (error) {
      const cancelled = controller.signal.aborted;
      return this.finish(current, {
        status: cancelled ? 'cancelled' : 'failed',
        error: cancelled
          ? 'Cancelled by user'
          : error instanceof Error
            ? error.message
            : String(error),
      });
    } finally {
      parentSignal?.removeEventListener('abort', abortFromParent);
      this.controllers.delete(record.id);
      this.progress.delete(record.id);
      this.lastProgressPublish.delete(record.id);
    }
  }

  private async finish(
    execution: ToolExecution,
    data: Prisma.ToolExecutionUncheckedUpdateInput,
  ) {
    const finishedAt = new Date();
    const updated = await this.deps.repository.update(execution.id, {
      ...data,
      finishedAt,
      durationMs: execution.startedAt
        ? finishedAt.getTime() - execution.startedAt.getTime()
        : null,
    });
    this.publish(updated);
    return updated;
  }

  private reportProgress(execution: ToolExecution, progress: ExecutionProgress) {
    this.progress.set(execution.id, progress);
    const now = Date.now();
    const last = this.lastProgressPublish.get(execution.id) ?? 0;
    if (now - last >= PROGRESS_THROTTLE_MS) {
      this.lastProgressPublish.set(execution.id, now);
      this.publish(execution);
    }
  }

  private publish(execution: ToolExecution) {
    this.deps.events.publish(execution.userId, {
      type: 'execution.updated',
      execution: toExecutionDto(execution, this.progress.get(execution.id) ?? null),
    });
  }

  private async findOwned(userId: string, id: string) {
    const execution = await this.deps.repository.findOwned(userId, id);
    if (!execution) throw AppError.notFound('Execution not found');
    return execution;
  }

  private async findPending(userId: string, id: string) {
    const execution = await this.findOwned(userId, id);
    if (
      execution.status !== 'pending_approval' ||
      !this.approvals.isPending(id)
    ) {
      throw new AppError(
        409,
        ErrorCode.Conflict,
        'This tool call is no longer waiting for approval',
      );
    }
    return execution;
  }
}
