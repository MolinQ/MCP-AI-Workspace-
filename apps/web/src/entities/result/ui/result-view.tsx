import { memo, useMemo } from 'react';
import { Download, Link2 } from 'lucide-react';
import type { ToolResult } from '@mcp-ai/shared';
import { downloadFile, safeFilename } from '@/shared/lib/download';
import { CopyButton } from '@/shared/ui';
import {
  buildResultViews,
  viewExport,
  viewFromText,
  viewTitle,
  type ResultView as ResultViewModel,
} from '../model/detect-result';
import { DataTable } from './data-table';
import { JsonTree } from './json-tree';
import { CodeView, MarkdownView } from './markdown-view';

function ViewBody({ view }: { view: ResultViewModel }) {
  switch (view.kind) {
    case 'table':
      return <DataTable columns={view.columns} rows={view.rows} />;
    case 'json':
      return <JsonTree value={view.value} />;
    case 'markdown':
      return <MarkdownView text={view.text} />;
    case 'code':
      return <CodeView text={view.text} language={view.language} />;
    case 'image':
      return (
        <img
          src={`data:${view.mimeType};base64,${view.data}`}
          alt="Tool result"
          className="max-h-96 rounded-md border border-border"
        />
      );
    case 'link':
      return (
        <p className="inline-flex items-center gap-1.5 font-mono text-xs">
          <Link2 aria-hidden="true" className="size-3.5" />
          {view.label}
        </p>
      );
    default:
      return (
        <pre className="max-h-96 overflow-auto rounded-md bg-surface-muted p-3 font-mono text-xs whitespace-pre-wrap">
          {view.text}
        </pre>
      );
  }
}

interface ResultSectionProps {
  view: ResultViewModel;
  name: string;
  defaultOpen: boolean;
}

function ResultSection({ view, name, defaultOpen }: ResultSectionProps) {
  const exported = viewExport(view);
  return (
    <details open={defaultOpen} className="group rounded-lg border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-medium select-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-90">
          ›
        </span>
        <span className="flex-1">{viewTitle(view)}</span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-border p-3">
        <div className="flex justify-end gap-1">
          <CopyButton getText={() => exported.text} />
          <button
            type="button"
            onClick={() =>
              downloadFile(
                `${safeFilename(name)}.${exported.extension}`,
                exported.text,
                exported.mimeType,
              )
            }
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
          >
            <Download aria-hidden="true" className="size-3.5" />
            Download
          </button>
        </div>
        <ViewBody view={view} />
      </div>
    </details>
  );
}

interface ResultViewProps {
  result: ToolResult;
  name: string;
}

export const ResultView = memo(function ResultView({ result, name }: ResultViewProps) {
  const views = useMemo(() => buildResultViews(result), [result]);

  if (views.length === 0) {
    return <p className="text-xs text-muted-foreground">The tool returned no content.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {views.map((view, index) => (
        <ResultSection
          key={index}
          view={view}
          name={`${name}-${index + 1}`}
          defaultOpen={index < 3}
        />
      ))}
    </div>
  );
});

export function ContentView({ text, mimeType }: { text: string; mimeType: string | null }) {
  const view = useMemo(() => viewFromText(text, mimeType), [text, mimeType]);
  return <ViewBody view={view} />;
}
