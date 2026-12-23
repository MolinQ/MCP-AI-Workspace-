import { memo, type ReactNode } from 'react';
import { PanelRightOpen, RotateCcw, Square, Wrench } from 'lucide-react';
import type { ToolExecutionDto } from '@mcp-ai/shared';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui';
import { useCancelExecution, useRetryExecution } from '../api/execution.queries';
import { canRetryExecution, isExecutionActive } from '../model/execution-status';
import { ApprovalControls } from './approval-controls';
import { ExecutionDuration } from './execution-duration';
import { ExecutionStatusBadge } from './execution-status-badge';

interface ExecutionCardProps {
  execution: ToolExecutionDto;
  onInspect?: (execution: ToolExecutionDto) => void;
  isSelected?: boolean;
  children?: ReactNode;
}

function ExecutionProgress({ execution }: { execution: ToolExecutionDto }) {
  const progress = execution.progress;
  if (execution.status !== 'running' || !progress) return null;
  const percent =
    progress.total && progress.total > 0
      ? Math.min(100, Math.round((progress.progress / progress.total) * 100))
      : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{progress.message ?? 'In progress'}</span>
        {percent !== null && <span className="tabular-nums">{percent}%</span>}
      </div>
      <progress
        value={percent ?? undefined}
        max={100}
        aria-label={`${execution.toolName} progress`}
        className="h-1.5 w-full overflow-hidden rounded-full accent-primary"
      />
    </div>
  );
}

export const ExecutionCard = memo(function ExecutionCard({
  execution,
  onInspect,
  isSelected,
  children,
}: ExecutionCardProps) {
  const cancel = useCancelExecution();
  const retry = useRetryExecution();
  const args = Object.keys(execution.arguments).length
    ? JSON.stringify(execution.arguments)
    : '{}';

  return (
    <article
      aria-label={`Tool call ${execution.toolName}`}
      className={cn(
        'flex flex-col gap-2.5 rounded-lg border bg-surface p-3 text-sm',
        isSelected ? 'border-primary ring-2 ring-ring' : 'border-border',
      )}
    >
      <header className="flex items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-surface-muted text-muted-foreground">
          <Wrench aria-hidden="true" className="size-3.5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5">
          <span className="truncate text-xs text-muted-foreground">
            {execution.serverName}
          </span>
          <span className="truncate font-mono text-[13px] font-medium">
            {execution.toolName}
          </span>
          {execution.attempt > 1 && (
            <span className="text-[11px] text-muted-foreground">
              attempt {execution.attempt}
            </span>
          )}
        </div>
        <ExecutionDuration execution={execution} />
        <ExecutionStatusBadge status={execution.status} />
        <div className="-my-1 -mr-1 flex">
          {isExecutionActive(execution) && (
            <IconButton
              icon={Square}
              label="Cancel execution"
              tone="danger"
              onClick={() => cancel.mutate(execution.id)}
              isLoading={cancel.isPending}
            />
          )}
          {canRetryExecution(execution) && (
            <IconButton
              icon={RotateCcw}
              label="Retry execution"
              onClick={() => retry.mutate(execution.id)}
              isLoading={retry.isPending}
            />
          )}
          {onInspect && (
            <IconButton
              icon={PanelRightOpen}
              label="Open in inspector"
              onClick={() => onInspect(execution)}
            />
          )}
        </div>
      </header>

      <code className="block truncate rounded-md bg-surface-muted px-2 py-1 font-mono text-xs text-muted-foreground">
        {args}
      </code>

      <ExecutionProgress execution={execution} />

      {execution.status === 'pending_approval' && execution.source === 'agent' && (
        <ApprovalControls execution={execution} />
      )}

      {execution.error && execution.status !== 'rejected' && (
        <p className="rounded-md bg-danger-soft px-2 py-1.5 text-xs break-words whitespace-pre-wrap text-danger">
          {execution.error}
        </p>
      )}

      {children}
    </article>
  );
});
