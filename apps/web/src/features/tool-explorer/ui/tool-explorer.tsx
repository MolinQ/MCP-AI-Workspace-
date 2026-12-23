import { useMemo, useState } from 'react';
import { FileText, PackageSearch, Wrench } from 'lucide-react';
import type { ToolPolicy } from '@mcp-ai/shared';
import { cn } from '@/shared/lib/cn';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { Alert, Badge, EmptyState, SearchInput, Select, Spinner } from '@/shared/ui';
import { useResources, useTools } from '../api/tool.queries';
import { groupCatalog, type CatalogFilter } from '../model/filter-catalog';
import { PolicyBadge } from './policy-select';

const ITEM_CLASS =
  'flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-surface-hover aria-pressed:bg-primary/10';

export function ToolExplorer() {
  const tools = useTools();
  const resources = useResources();
  const selection = useWorkspaceUi((state) => state.selection);
  const inspect = useWorkspaceUi((state) => state.inspect);
  const [filter, setFilter] = useState<CatalogFilter>({ search: '', serverId: '', policy: '' });

  const servers = useMemo(() => {
    const names = new Map<string, string>();
    tools.data?.forEach((tool) => names.set(tool.serverId, tool.serverName));
    resources.data?.forEach((resource) => names.set(resource.serverId, resource.serverName));
    return [...names.entries()];
  }, [tools.data, resources.data]);

  const groups = useMemo(
    () => groupCatalog(tools.data ?? [], resources.data ?? [], filter),
    [tools.data, resources.data, filter],
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-2 border-b border-border p-3">
        <SearchInput
          label="Search tools and resources"
          placeholder="Search tools and resources"
          value={filter.search}
          onChange={(event) => setFilter((current) => ({ ...current, search: event.target.value }))}
        />
        <div className="flex gap-2">
          <Select
            aria-label="Filter by server"
            className="h-8 text-xs"
            value={filter.serverId}
            onChange={(event) => setFilter((current) => ({ ...current, serverId: event.target.value }))}
          >
            <option value="">All servers</option>
            {servers.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by permission"
            className="h-8 text-xs"
            value={filter.policy}
            onChange={(event) =>
              setFilter((current) => ({ ...current, policy: event.target.value as ToolPolicy | '' }))
            }
          >
            <option value="">Any permission</option>
            <option value="ask">Ask</option>
            <option value="trusted">Trusted</option>
            <option value="blocked">Blocked</option>
          </Select>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {(tools.isPending || resources.isPending) && (
          <Spinner className="mx-auto mt-6 size-5" label="Loading tools" />
        )}
        {tools.isError && <Alert tone="danger">Could not load tools: {tools.error.message}</Alert>}
        {tools.isSuccess && groups.length === 0 && (
          <EmptyState
            icon={PackageSearch}
            title={filter.search ? 'Nothing matches your search' : 'No tools available'}
            description={filter.search ? undefined : 'Connect an MCP server to discover its tools.'}
          />
        )}

        {groups.map((group) => (
          <details key={group.serverId} open className="group mb-2">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold select-none hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-90">
                ›
              </span>
              <span className="flex-1 truncate">{group.serverName}</span>
              <Badge>{group.tools.length}</Badge>
            </summary>

            <ul className="mt-1 flex flex-col gap-0.5 pl-3" aria-label={`${group.serverName} tools`}>
              {group.tools.map((tool) => {
                const selected =
                  selection?.type === 'tool' &&
                  selection.serverId === tool.serverId &&
                  selection.toolName === tool.name;
                return (
                  <li key={tool.name}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => inspect({ type: 'tool', serverId: tool.serverId, toolName: tool.name })}
                      className={ITEM_CLASS}
                    >
                      <span className="flex items-center gap-1.5">
                        <Wrench aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate font-mono text-xs">{tool.name}</span>
                        {tool.annotations?.destructiveHint && <Badge tone="danger">destructive</Badge>}
                        <PolicyBadge policy={tool.policy} />
                      </span>
                      {tool.description && (
                        <span className="line-clamp-2 pl-4.5 text-[11px] text-muted-foreground">
                          {tool.description}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              {group.resources.map((resource) => {
                const selected =
                  selection?.type === 'resource' &&
                  selection.serverId === resource.serverId &&
                  selection.uri === resource.uri;
                return (
                  <li key={resource.uri}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => inspect({ type: 'resource', serverId: resource.serverId, uri: resource.uri })}
                      className={cn(ITEM_CLASS)}
                    >
                      <span className="flex items-center gap-1.5">
                        <FileText aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
                        <span className="flex-1 truncate text-xs">{resource.title ?? resource.name}</span>
                        {resource.mimeType && <Badge>{resource.mimeType}</Badge>}
                      </span>
                      <span className="truncate pl-4.5 font-mono text-[11px] text-muted-foreground">
                        {resource.uri}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
