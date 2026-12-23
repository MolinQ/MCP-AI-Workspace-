import { memo, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { TableRow } from '../model/detect-result';

type SortState = { column: string; direction: 'asc' | 'desc' } | null;

function formatCell(value: unknown) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function compare(a: unknown, b: unknown) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const numberA = Number(a);
  const numberB = Number(b);
  if (!Number.isNaN(numberA) && !Number.isNaN(numberB) && a !== '' && b !== '') {
    return numberA - numberB;
  }
  return formatCell(a).localeCompare(formatCell(b));
}

interface DataTableProps {
  columns: string[];
  rows: TableRow[];
  caption?: string;
}

export const DataTable = memo(function DataTable({ columns, rows, caption }: DataTableProps) {
  const [sort, setSort] = useState<SortState>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const factor = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => compare(a[sort.column], b[sort.column]) * factor);
  }, [rows, sort]);

  const toggleSort = (column: string) =>
    setSort((current) =>
      current?.column !== column
        ? { column, direction: 'asc' }
        : current.direction === 'asc'
          ? { column, direction: 'desc' }
          : null,
    );

  return (
    <div className="max-h-[28rem] overflow-auto rounded-md border border-border">
      <table className="w-full border-collapse text-xs">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="sticky top-0 bg-surface-muted">
          <tr>
            {columns.map((column) => {
              const direction = sort?.column === column ? sort.direction : null;
              return (
                <th
                  key={column}
                  scope="col"
                  aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}
                  className="border-b border-border px-2.5 py-2 text-left font-medium whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(column)}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-primary"
                  >
                    {column}
                    {direction === 'asc' && <ArrowUp aria-hidden="true" className="size-3" />}
                    {direction === 'desc' && <ArrowDown aria-hidden="true" className="size-3" />}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, index) => (
            <tr
              key={index}
              className="border-b border-border last:border-b-0 even:bg-surface-muted/40 hover:bg-surface-hover [content-visibility:auto] [contain-intrinsic-size:auto_33px]"
            >
              {columns.map((column) => (
                <td key={column} className="max-w-72 truncate px-2.5 py-2 font-mono" title={formatCell(row[column])}>
                  {formatCell(row[column])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
