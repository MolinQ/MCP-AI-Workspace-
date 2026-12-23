import type { ExecutionStatus, ToolExecutionDto } from '@mcp-ai/shared';
import type { BadgeTone } from '@/shared/ui';

export const executionStatusMeta: Record<
  ExecutionStatus,
  { label: string; tone: BadgeTone }
> = {
  pending_approval: { label: 'Awaiting approval', tone: 'warning' },
  running: { label: 'Running', tone: 'primary' },
  succeeded: { label: 'Succeeded', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  interrupted: { label: 'Interrupted', tone: 'warning' },
};

const RETRYABLE: ExecutionStatus[] = ['failed', 'cancelled', 'interrupted', 'rejected'];

export function isExecutionActive(execution: ToolExecutionDto) {
  return execution.status === 'running' || execution.status === 'pending_approval';
}

export function canRetryExecution(execution: ToolExecutionDto) {
  return RETRYABLE.includes(execution.status) && execution.serverId !== null;
}

export function executionElapsedMs(execution: ToolExecutionDto, now: number) {
  if (execution.durationMs !== null) return execution.durationMs;
  if (!execution.startedAt) return null;
  return now - new Date(execution.startedAt).getTime();
}
