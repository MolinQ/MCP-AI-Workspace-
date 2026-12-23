import type { ComponentProps, ComponentType } from 'react';
import { cn } from '../lib/cn';
import { Spinner } from './spinner';

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  isLoading?: boolean;
  tone?: 'default' | 'danger';
  size?: 'sm' | 'md';
}

export function IconButton({
  icon: Icon,
  label,
  isLoading,
  tone = 'default',
  size = 'sm',
  className,
  disabled,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      title={label}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'size-7' : 'size-9',
        tone === 'danger' ? 'hover:text-danger' : 'hover:text-foreground',
        className,
      )}
      {...props}
    >
      {isLoading ? <Spinner className="size-3.5" /> : <Icon aria-hidden className="size-3.5" />}
      <span className="sr-only">{label}</span>
    </button>
  );
}
