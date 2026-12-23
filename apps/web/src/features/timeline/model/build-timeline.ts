import type {
  ConversationDetailDto,
  MessageStatus,
  RunDto,
  ToolExecutionDto,
} from '@mcp-ai/shared';

export type TimelineStep =
  | { kind: 'user'; id: string; at: string; text: string }
  | {
      kind: 'assistant';
      id: string;
      at: string;
      text: string;
      status: MessageStatus;
      toolCount: number;
    }
  | { kind: 'approval'; id: string; at: string; execution: ToolExecutionDto }
  | { kind: 'tool'; id: string; at: string; execution: ToolExecutionDto }
  | { kind: 'run-end'; id: string; at: string; run: RunDto };

export interface TimelineRun {
  key: string;
  number: number;
  run: RunDto | null;
  steps: TimelineStep[];
}

const KIND_ORDER: Record<TimelineStep['kind'], number> = {
  user: 0,
  assistant: 1,
  approval: 2,
  tool: 3,
  'run-end': 4,
};

function executionSteps(execution: ToolExecutionDto): TimelineStep[] {
  const steps: TimelineStep[] = [];
  if (execution.approval && execution.approval !== 'trusted') {
    steps.push({
      kind: 'approval',
      id: `approval-${execution.id}`,
      at: execution.decidedAt ?? execution.createdAt,
      execution,
    });
  }
  if (execution.status !== 'rejected' && execution.status !== 'pending_approval') {
    steps.push({
      kind: 'tool',
      id: `tool-${execution.id}`,
      at: execution.startedAt ?? execution.createdAt,
      execution,
    });
  }
  return steps;
}

function sortSteps(steps: TimelineStep[]) {
  return steps.sort(
    (a, b) => a.at.localeCompare(b.at) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind],
  );
}

export function buildTimeline(detail: ConversationDetailDto): TimelineRun[] {
  const groups = new Map<string, TimelineStep[]>();
  const push = (key: string, step: TimelineStep) => {
    const list = groups.get(key) ?? [];
    list.push(step);
    groups.set(key, list);
  };

  for (const message of detail.messages) {
    const key = message.runId ?? 'unassigned';
    if (message.role === 'user') {
      push(key, { kind: 'user', id: message.id, at: message.createdAt, text: message.content });
    } else if (message.role === 'assistant') {
      if (!message.content && message.toolCalls.length === 0 && message.status === 'complete') {
        continue;
      }
      push(key, {
        kind: 'assistant',
        id: message.id,
        at: message.createdAt,
        text: message.content,
        status: message.status,
        toolCount: message.toolCalls.length,
      });
    }
  }

  for (const execution of detail.executions) {
    executionSteps(execution).forEach((step) => push(execution.runId ?? 'unassigned', step));
  }

  const runs = [...detail.runs].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const timeline: TimelineRun[] = runs.map((run, index) => {
    const steps = groups.get(run.id) ?? [];
    if (run.finishedAt) {
      steps.push({ kind: 'run-end', id: `end-${run.id}`, at: run.finishedAt, run });
    }
    return { key: run.id, number: index + 1, run, steps: sortSteps(steps) };
  });

  const unassigned = groups.get('unassigned');
  if (unassigned?.length) {
    timeline.unshift({ key: 'unassigned', number: 0, run: null, steps: sortSteps(unassigned) });
  }
  return timeline;
}
