import { useQueryClient } from '@tanstack/react-query';
import type { ConversationDetailDto, ToolExecutionDto } from '@mcp-ai/shared';
import { ExecutionCard, useManualExecutions } from '@/entities/execution';
import { JsonTree, ResultView } from '@/entities/result';
import { useConversation } from '@/features/chat';
import { formatTime } from '@/shared/lib/format';
import { Alert } from '@/shared/ui';

function useExecution(executionId: string, conversationId: string | null) {
  const detail = useConversation(conversationId ?? undefined);
  const manual = useManualExecutions();
  const queryClient = useQueryClient();

  const fromDetail = detail.data?.executions.find((execution) => execution.id === executionId);
  if (fromDetail) return fromDetail;
  const fromManual = manual.data?.find((execution) => execution.id === executionId);
  if (fromManual) return fromManual;
  const cached = queryClient
    .getQueriesData<ConversationDetailDto>({ queryKey: ['conversation'] })
    .flatMap(([, data]) => data?.executions ?? [])
    .find((execution) => execution.id === executionId);
  return cached;
}

function Attempts({ executions, current }: { executions: ToolExecutionDto[]; current: string }) {
  if (executions.length < 2) return null;
  return (
    <section aria-label="Attempts" className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Attempts</h3>
      <ol className="flex flex-col gap-1 text-xs">
        {executions.map((execution) => (
          <li key={execution.id} className={execution.id === current ? 'font-medium' : 'text-muted-foreground'}>
            #{execution.attempt} · {execution.status} · {formatTime(execution.createdAt)}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ExecutionInspector({
  executionId,
  conversationId,
}: {
  executionId: string;
  conversationId: string | null;
}) {
  const execution = useExecution(executionId, conversationId);
  const detail = useConversation(conversationId ?? undefined);

  if (!execution) {
    return <Alert tone="info">This execution is not available anymore.</Alert>;
  }

  const attempts =
    execution.toolCallId && detail.data
      ? detail.data.executions
          .filter((candidate) => candidate.toolCallId === execution.toolCallId)
          .sort((a, b) => a.attempt - b.attempt)
      : [];

  return (
    <div className="flex flex-col gap-4">
      <ExecutionCard execution={execution} />
      <Attempts executions={attempts} current={execution.id} />
      <section aria-label="Arguments" className="flex flex-col gap-1.5">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Arguments</h3>
        <div className="rounded-lg border border-border p-2">
          <JsonTree value={execution.arguments} defaultExpandDepth={3} />
        </div>
      </section>
      <section aria-label="Result" className="flex flex-col gap-1.5">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Result</h3>
        {execution.result ? (
          <ResultView result={execution.result} name={`${execution.toolName}-${execution.id.slice(0, 8)}`} />
        ) : (
          <p className="text-xs text-muted-foreground">
            {execution.status === 'running' || execution.status === 'pending_approval'
              ? 'Waiting for the result…'
              : 'No result was produced.'}
          </p>
        )}
      </section>
    </div>
  );
}
