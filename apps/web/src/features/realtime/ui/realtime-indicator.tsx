import { cn } from '@/shared/lib/cn';
import { useRealtimeStore } from '@/shared/model/realtime.store';

const labels = {
  open: 'Live',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting',
  closed: 'Offline',
} as const;

export function RealtimeIndicator() {
  const status = useRealtimeStore((state) => state.status);
  return (
    <span
      role="status"
      className="hidden items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground md:inline-flex"
      title="Real-time updates connection"
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          status === 'open' && 'bg-success',
          (status === 'connecting' || status === 'reconnecting') && 'animate-pulse bg-warning',
          status === 'closed' && 'bg-danger',
        )}
      />
      {labels[status]}
    </span>
  );
}
