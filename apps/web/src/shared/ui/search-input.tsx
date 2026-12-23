import type { ComponentProps } from 'react';
import { Search } from 'lucide-react';
import { cn } from '../lib/cn';

interface SearchInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: string;
}

export function SearchInput({ label, className, ...props }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        aria-label={label}
        enterKeyHint="search"
        className="h-8 w-full rounded-lg border border-border bg-surface pr-2 pl-8 text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        {...props}
      />
    </div>
  );
}
