import { memo, useId } from 'react';
import {
  Pencil,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Terminal,
  Trash2,
  Unplug,
  Globe,
} from 'lucide-react';
import type { McpServerDto, ToolPolicy } from '@mcp-ai/shared';
import { ServerStatusBadge } from '@/entities/server';
import { formatRelativeTime, pluralize } from '@/shared/lib/format';
import { Badge, IconButton, Select } from '@/shared/ui';
import {
  useConnectServer,
  useDisconnectServer,
  useRefreshServer,
  useSetServerPolicy,
} from '../api/server.queries';

interface ServerCardProps {
  server: McpServerDto;
  onEdit: (server: McpServerDto) => void;
  onDelete: (server: McpServerDto) => void;
}

export const ServerCard = memo(function ServerCard({ server, onEdit, onDelete }: ServerCardProps) {
  const connect = useConnectServer();
  const disconnect = useDisconnectServer();
  const refresh = useRefreshServer();
  const setPolicy = useSetServerPolicy();
  const policyId = useId();
  const isConnected = server.status === 'connected';
  const TransportIcon = server.transport === 'stdio' ? Terminal : Globe;
  const target =
    server.transport === 'stdio'
      ? [server.command, ...server.args].join(' ')
      : server.url;

  return (
    <article
      aria-label={server.name}
      className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-3"
    >
      <header className="flex items-start gap-2">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-surface-muted text-muted-foreground">
          <TransportIcon aria-hidden="true" className="size-3.5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="truncate text-sm font-medium">{server.name}</h3>
          <ServerStatusBadge status={server.status} />
        </div>
        <div className="flex">
          {isConnected && (
            <IconButton
              icon={RefreshCw}
              label="Refresh tools"
              onClick={() => refresh.mutate(server.id)}
              isLoading={refresh.isPending}
            />
          )}
          <IconButton icon={Pencil} label={`Edit ${server.name}`} onClick={() => onEdit(server)} />
          <IconButton
            icon={Trash2}
            label={`Remove ${server.name}`}
            tone="danger"
            onClick={() => onDelete(server)}
          />
        </div>
      </header>

      <p className="truncate font-mono text-[11px] text-muted-foreground" title={target ?? ''}>
        {target}
      </p>

      {server.status === 'error' && server.error && (
        <details className="rounded-md bg-danger-soft px-2 py-1.5 text-xs text-danger">
          <summary className="cursor-pointer font-medium">
            {server.error.split('\n')[0]}
          </summary>
          <pre className="mt-1.5 max-h-40 overflow-auto font-mono text-[11px] whitespace-pre-wrap">
            {server.error}
          </pre>
        </details>
      )}

      {isConnected && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>{pluralize(server.toolCount, 'tool')}</Badge>
          <Badge>{pluralize(server.resourceCount, 'resource')}</Badge>
          {server.capabilities?.prompts && <Badge>prompts</Badge>}
          {server.capabilities?.logging && <Badge>logging</Badge>}
          {server.serverInfo && (
            <Badge tone="primary" title="Server implementation">
              {server.serverInfo.name} {server.serverInfo.version}
            </Badge>
          )}
          {server.connectedAt && (
            <span className="text-[11px] text-muted-foreground">
              connected {formatRelativeTime(server.connectedAt)}
            </span>
          )}
        </div>
      )}

      {isConnected && server.instructions && (
        <p className="line-clamp-2 text-xs text-muted-foreground">{server.instructions}</p>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
        {isConnected ? (
          <div className="flex items-center gap-1.5">
            <label htmlFor={policyId} className="text-[11px] text-muted-foreground">
              AI access
            </label>
            <Select
              id={policyId}
              className="h-7 w-auto py-0 text-xs"
              value=""
              disabled={setPolicy.isPending}
              onChange={(event) => {
                if (event.target.value) {
                  setPolicy.mutate({
                    serverId: server.id,
                    policy: event.target.value as ToolPolicy,
                  });
                }
              }}
            >
              <option value="">Set all tools…</option>
              <option value="ask">Ask every time</option>
              <option value="trusted">Trust all</option>
              <option value="blocked">Block all</option>
            </Select>
          </div>
        ) : (
          <span />
        )}
        <div className="flex gap-1">
          {server.status === 'error' && (
            <button
              type="button"
              onClick={() => connect.mutate(server.id)}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-primary hover:bg-surface-hover"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Reconnect
            </button>
          )}
          {server.status === 'disconnected' && (
            <button
              type="button"
              onClick={() => connect.mutate(server.id)}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-primary hover:bg-surface-hover"
            >
              <PlugZap aria-hidden="true" className="size-3.5" />
              Connect
            </button>
          )}
          {(isConnected || server.status === 'connecting') && (
            <button
              type="button"
              onClick={() => disconnect.mutate(server.id)}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            >
              <Unplug aria-hidden="true" className="size-3.5" />
              Disconnect
            </button>
          )}
        </div>
      </footer>
    </article>
  );
});
