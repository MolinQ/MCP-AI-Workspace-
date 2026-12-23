import {
  ACTIVE_RUN_STATUSES,
  type ConversationDetailDto,
  type MessageDto,
  type RunDto,
  type ToolCallDto,
  type ToolExecutionDto,
} from '@mcp-ai/shared';

export interface ToolCallView {
  call: ToolCallDto;
  executions: ToolExecutionDto[];
}

export type ChatItem =
  | { kind: 'user'; id: string; message: MessageDto }
  | { kind: 'assistant'; id: string; message: MessageDto; toolCalls: ToolCallView[] }
  | { kind: 'run-notice'; id: string; run: RunDto };

const NOTICE_STATUSES = new Set(['failed', 'cancelled', 'interrupted']);

function groupExecutions(executions: ToolExecutionDto[]) {
  const byCall = new Map<string, ToolExecutionDto[]>();
  for (const execution of executions) {
    if (!execution.toolCallId) continue;
    const list = byCall.get(execution.toolCallId) ?? [];
    list.push(execution);
    byCall.set(execution.toolCallId, list);
  }
  byCall.forEach((list) => list.sort((a, b) => a.attempt - b.attempt));
  return byCall;
}

export function buildChatItems(detail: ConversationDetailDto): ChatItem[] {
  const executionsByCall = groupExecutions(detail.executions);
  const lastMessageIndexByRun = new Map<string, number>();
  const items: ChatItem[] = [];

  for (const message of detail.messages) {
    if (message.role === 'tool') continue;
    if (message.role === 'user') {
      items.push({ kind: 'user', id: message.id, message });
    } else {
      const isEmpty =
        !message.content.trim() &&
        message.toolCalls.length === 0 &&
        message.status !== 'streaming';
      if (isEmpty) continue;
      items.push({
        kind: 'assistant',
        id: message.id,
        message,
        toolCalls: message.toolCalls.map((call) => ({
          call,
          executions: executionsByCall.get(call.id) ?? [],
        })),
      });
    }
    if (message.runId) lastMessageIndexByRun.set(message.runId, items.length - 1);
  }

  const notices = detail.runs
    .filter((run) => NOTICE_STATUSES.has(run.status))
    .map((run) => ({ run, index: lastMessageIndexByRun.get(run.id) ?? items.length - 1 }))
    .sort((a, b) => b.index - a.index);

  for (const { run, index } of notices) {
    items.splice(index + 1, 0, { kind: 'run-notice', id: `notice-${run.id}`, run });
  }

  return items;
}

export function findActiveRun(detail: ConversationDetailDto | undefined) {
  return detail?.runs.find((run) => ACTIVE_RUN_STATUSES.includes(run.status)) ?? null;
}

export function latestRun(detail: ConversationDetailDto | undefined) {
  if (!detail || detail.runs.length === 0) return null;
  return detail.runs.reduce((latest, run) =>
    run.startedAt > latest.startedAt ? run : latest,
  );
}
