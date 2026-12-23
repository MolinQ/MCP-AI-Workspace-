import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const alertVariants = cva(
  'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm',
  {
    variants: {
      tone: {
        danger: 'border-danger/30 bg-danger-soft text-danger',
        success: 'border-success/30 bg-success-soft text-success',
        info: 'border-border bg-surface-muted text-foreground',
      },
    },
    defaultVariants: { tone: 'info' },
  },
);

const icons = { danger: CircleAlert, success: CircleCheck, info: Info };

interface AlertProps extends VariantProps<typeof alertVariants> {
  children: ReactNode;
  className?: string;
}

export function Alert({ tone = 'info', children, className }: AlertProps) {
  const Icon = icons[tone ?? 'info'];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(alertVariants({ tone }), className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
