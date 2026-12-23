import { Timer } from 'lucide-react';
import type { ToolExecutionDto } from '@mcp-ai/shared';
import { formatDuration } from '@/shared/lib/format';
import { useNow } from '@/shared/lib/use-now';
import { executionElapsedMs } from '../model/execution-status';

export function ExecutionDuration({ execution }: { execution: ToolExecutionDto }) {
  const running = execution.status === 'running';
  const now = useNow(running);
  const elapsed = executionElapsedMs(execution, now);
  if (elapsed === null) return null;

  return (
    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground tabular-nums">
      <Timer aria-hidden="true" className="size-3" />
      {formatDuration(elapsed)}
    </span>
  );
}
