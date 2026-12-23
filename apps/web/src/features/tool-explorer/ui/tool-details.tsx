import { useMemo } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { ToolDto } from '@mcp-ai/shared';
import { ExecutionCard, useManualExecutions, useRunTool } from '@/entities/execution';
import { JsonTree, ResultView } from '@/entities/result';
import { SchemaForm, useSchemaForm, type JsonSchema } from '@/shared/schema-form';
import { Alert, Badge, Button } from '@/shared/ui';
import { useTools } from '../api/tool.queries';
import { PolicySelect } from './policy-select';

const RECENT_RUNS = 5;

function ToolRunner({ tool }: { tool: ToolDto }) {
  const form = useSchemaForm(tool.inputSchema as JsonSchema);
  const runTool = useRunTool();
  const executions = useManualExecutions();

  const recent = useMemo(
    () =>
      (executions.data ?? [])
        .filter((execution) => execution.serverId === tool.serverId && execution.toolName === tool.name)
        .slice(0, RECENT_RUNS),
    [executions.data, tool.name, tool.serverId],
  );
  const latest = recent[0];

  return (
    <>
      <SchemaForm
        form={form}
        onSubmit={(args) => runTool.mutate({ serverId: tool.serverId, toolName: tool.name, args })}
        actions={
          <>
            <Button type="submit" size="sm" isLoading={runTool.isPending}>
              <Play aria-hidden="true" className="size-3.5" />
              Run tool
            </Button>
            <Button size="sm" variant="ghost" onClick={form.reset}>
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Reset
            </Button>
          </>
        }
      />

      {recent.length > 0 && (
        <section aria-label="Recent runs" className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Recent runs
          </h3>
          {latest && (
            <ExecutionCard execution={latest}>
              {latest.result && latest.status === 'succeeded' && (
                <ResultView result={latest.result} name={`${tool.name}-result`} />
              )}
            </ExecutionCard>
          )}
          {recent.slice(1).map((execution) => (
            <ExecutionCard key={execution.id} execution={execution} />
          ))}
        </section>
      )}
    </>
  );
}

export function ToolDetails({ serverId, toolName }: { serverId: string; toolName: string }) {
  const tools = useTools();
  const tool = tools.data?.find(
    (candidate) => candidate.serverId === serverId && candidate.name === toolName,
  );

  if (tools.isPending) return null;
  if (!tool) {
    return (
      <Alert tone="info">
        This tool is no longer available. Its server may have been disconnected.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs text-muted-foreground">{tool.serverName}</p>
        <h2 className="font-mono text-base font-semibold break-all">{tool.name}</h2>
        {tool.title && <p className="text-sm">{tool.title}</p>}
        <div className="flex flex-wrap gap-1">
          {tool.annotations?.readOnlyHint && <Badge tone="success">read-only</Badge>}
          {tool.annotations?.destructiveHint && <Badge tone="danger">destructive</Badge>}
          {tool.annotations?.idempotentHint && <Badge>idempotent</Badge>}
          {tool.annotations?.openWorldHint && <Badge>open world</Badge>}
        </div>
        {tool.description && (
          <p className="text-sm whitespace-pre-line text-muted-foreground">{tool.description}</p>
        )}
      </header>

      <PolicySelect tool={tool} />

      <details className="rounded-lg border border-border">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium">Input schema</summary>
        <div className="border-t border-border p-3">
          <JsonTree value={tool.inputSchema} defaultExpandDepth={3} />
        </div>
      </details>

      <ToolRunner key={`${tool.serverId}:${tool.name}`} tool={tool} />
    </div>
  );
}
