import { useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { cn } from '../lib/cn';

type CopyState = 'idle' | 'copied' | 'failed';

const FEEDBACK_MS = 1800;
const messages: Record<CopyState, string> = {
  idle: '',
  copied: 'Copied',
  failed: 'Copy failed',
};

interface CopyButtonProps {
  getText: () => string;
  label?: string;
  className?: string;
}

export function CopyButton({ getText, label = 'Copy', className }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(getText());
      setState('copied');
    } catch {
      setState('failed');
    }
    timer.current = setTimeout(() => setState('idle'), FEEDBACK_MS);
  };

  const Icon = state === 'copied' ? Check : state === 'failed' ? X : Copy;

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={copy}
        className={cn(
          'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground',
          state === 'copied' && 'text-success',
          state === 'failed' && 'text-danger',
          className,
        )}
      >
        <Icon aria-hidden="true" className="size-3.5" />
        {label}
      </button>
      <span
        aria-live="polite"
        className={cn(
          'pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-foreground px-1.5 py-0.5 text-[11px] whitespace-nowrap text-background transition-opacity',
          state === 'idle' ? 'opacity-0' : 'opacity-100',
        )}
      >
        {messages[state]}
      </span>
    </span>
  );
}
