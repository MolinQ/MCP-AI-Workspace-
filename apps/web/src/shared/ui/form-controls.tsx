import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

const controlClass = cn(
  'w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-foreground transition-colors',
  'placeholder:text-muted-foreground hover:border-border-strong',
  'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring',
  'aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60',
);

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea className={cn(controlClass, 'min-h-20 py-2', className)} {...props} />
  );
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(controlClass, 'h-10 pr-8', className)} {...props} />;
}

export function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="checkbox"
      className={cn('size-4 cursor-pointer accent-primary', className)}
      {...props}
    />
  );
}
