import { memo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

const PAGE_SIZE = 100;

function Primitive({ value }: { value: unknown }) {
  if (value === null) return <span className="text-muted-foreground">null</span>;
  if (typeof value === 'string') {
    return <span className="break-all text-success">"{value}"</span>;
  }
  if (typeof value === 'number') return <span className="text-primary">{value}</span>;
  if (typeof value === 'boolean') return <span className="text-warning">{String(value)}</span>;
  return <span>{String(value)}</span>;
}

interface JsonNodeProps {
  name: string | null;
  value: unknown;
  depth: number;
  defaultExpandDepth: number;
}

const JsonNode = memo(function JsonNode({
  name,
  value,
  depth,
  defaultExpandDepth,
}: JsonNodeProps) {
  const isContainer = typeof value === 'object' && value !== null;
  const [expanded, setExpanded] = useState(depth < defaultExpandDepth);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const label = name !== null && (
    <span className="text-foreground">
      {name}
      <span className="text-muted-foreground">: </span>
    </span>
  );

  if (!isContainer) {
    return (
      <div className="pl-5 leading-6">
        {label}
        <Primitive value={value} />
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value as Record<string, unknown>);
  const summary = Array.isArray(value)
    ? `Array(${entries.length})`
    : `{${entries.length} ${entries.length === 1 ? 'key' : 'keys'}}`;

  return (
    <div className="leading-6">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
        className="inline-flex cursor-pointer items-center gap-1 rounded text-left hover:bg-surface-hover"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn('size-4 text-muted-foreground transition-transform', expanded && 'rotate-90')}
        />
        {label}
        <span className="text-muted-foreground">{summary}</span>
      </button>
      {expanded && (
        <div className="ml-2 border-l border-border pl-2">
          {entries.slice(0, limit).map(([key, child]) => (
            <JsonNode
              key={key}
              name={key}
              value={child}
              depth={depth + 1}
              defaultExpandDepth={defaultExpandDepth}
            />
          ))}
          {entries.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((current) => current + PAGE_SIZE)}
              className="cursor-pointer pl-5 text-primary hover:underline"
            >
              Show {Math.min(PAGE_SIZE, entries.length - limit)} more of{' '}
              {entries.length - limit}
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export function JsonTree({ value, defaultExpandDepth = 2 }: { value: unknown; defaultExpandDepth?: number }) {
  return (
    <div className="overflow-x-auto font-mono text-xs">
      <JsonNode name={null} value={value} depth={0} defaultExpandDepth={defaultExpandDepth} />
    </div>
  );
}
