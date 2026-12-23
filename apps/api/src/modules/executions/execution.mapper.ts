import {
  toolResultSchema,
  type ApprovalState,
  type ExecutionProgress,
  type ExecutionSource,
  type ExecutionStatus,
  type ToolExecutionDto,
  type ToolResult,
} from '@mcp-ai/shared';
import type { ToolExecution } from '../../generated/prisma/client.js';

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toResult(value: unknown): ToolResult | null {
  const parsed = toolResultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function toExecutionDto(
  execution: ToolExecution,
  progress: ExecutionProgress | null = null,
): ToolExecutionDto {
  return {
    id: execution.id,
    serverId: execution.serverId,
    serverName: execution.serverName,
    toolName: execution.toolName,
    arguments: toRecord(execution.arguments),
    status: execution.status as ExecutionStatus,
    source: execution.source as ExecutionSource,
    runId: execution.runId,
    conversationId: execution.conversationId,
    toolCallId: execution.toolCallId,
    result: toResult(execution.result),
    error: execution.error,
    attempt: execution.attempt,
    retryOfId: execution.retryOfId,
    approval: (execution.approval as ApprovalState | null) ?? null,
    decidedAt: execution.decidedAt?.toISOString() ?? null,
    progress,
    createdAt: execution.createdAt.toISOString(),
    startedAt: execution.startedAt?.toISOString() ?? null,
    finishedAt: execution.finishedAt?.toISOString() ?? null,
    durationMs: execution.durationMs,
  };
}

export function resultToText(result: ToolResult | null, limit = 4000) {
  if (!result) return '';
  const parts = result.content.map((block) => {
    if (block.type === 'text') return block.text ?? '';
    if (block.type === 'resource') {
      return block.resource?.text ?? `[resource ${block.resource?.uri ?? ''}]`;
    }
    if (block.type === 'resource_link') return `[resource link ${block.uri ?? ''}]`;
    return `[${block.type} content${block.mimeType ? ` ${block.mimeType}` : ''}]`;
  });
  if (parts.length === 0 && result.structuredContent !== undefined) {
    parts.push(JSON.stringify(result.structuredContent));
  }
  const text = parts.join('\n').trim();
  return text.length > limit ? `${text.slice(0, limit)}\n…[truncated]` : text;
}
