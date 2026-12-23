import { Spinner } from './spinner';

export function FullScreenLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="grid h-full place-items-center">
      <Spinner className="size-6 text-muted-foreground" label={label} />
    </div>
  );
}
