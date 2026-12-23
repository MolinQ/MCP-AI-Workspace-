import type { ServerStatus } from '@mcp-ai/shared';
import { cn } from '@/shared/lib/cn';

const meta: Record<ServerStatus, { label: string; dot: string }> = {
  connected: { label: 'Connected', dot: 'bg-success' },
  connecting: { label: 'Connecting', dot: 'bg-warning animate-pulse' },
  error: { label: 'Error', dot: 'bg-danger' },
  disconnected: { label: 'Disconnected', dot: 'bg-muted-foreground/60' },
};

export function ServerStatusDot({ status }: { status: ServerStatus }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-2 shrink-0 rounded-full', meta[status].dot)}
    />
  );
}

export function ServerStatusBadge({ status }: { status: ServerStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <ServerStatusDot status={status} />
      {meta[status].label}
    </span>
  );
}
