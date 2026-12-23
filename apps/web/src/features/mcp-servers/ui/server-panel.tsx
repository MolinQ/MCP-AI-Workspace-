import { useState } from 'react';
import { Plus, Server } from 'lucide-react';
import type { McpServerDto } from '@mcp-ai/shared';
import { Alert, Button, ConfirmDialog, EmptyState, Spinner } from '@/shared/ui';
import { useDeleteServer, useServers } from '../api/server.queries';
import { ServerCard } from './server-card';
import { ServerFormDialog } from './server-form-dialog';

type FormState = { open: false } | { open: true; server: McpServerDto | null };

export function ServerPanel() {
  const servers = useServers();
  const deleteServer = useDeleteServer();
  const [form, setForm] = useState<FormState>({ open: false });
  const [toDelete, setToDelete] = useState<McpServerDto | null>(null);

  const openCreate = () => setForm({ open: true, server: null });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 py-2.5">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          MCP servers
        </h2>
        <Button size="sm" variant="secondary" onClick={openCreate}>
          <Plus aria-hidden="true" className="size-3.5" />
          Add
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3">
        {servers.isPending && <Spinner className="mx-auto mt-6 size-5" label="Loading servers" />}
        {servers.isError && (
          <Alert tone="danger">Could not load servers: {servers.error.message}</Alert>
        )}
        {servers.data?.length === 0 && (
          <EmptyState
            icon={Server}
            title="No servers yet"
            description="Add an MCP server to give the assistant tools and resources."
            action={<Button size="sm" onClick={openCreate}>Add server</Button>}
          />
        )}
        {servers.data?.map((server) => (
          <ServerCard
            key={server.id}
            server={server}
            onEdit={(selected) => setForm({ open: true, server: selected })}
            onDelete={setToDelete}
          />
        ))}
      </div>

      <ServerFormDialog
        open={form.open}
        server={form.open ? form.server : null}
        onClose={() => setForm({ open: false })}
      />
      <ConfirmDialog
        open={toDelete !== null}
        title={`Remove ${toDelete?.name ?? 'server'}?`}
        description="The connection is closed and its tool permissions are deleted. Execution history is kept."
        confirmLabel="Remove"
        isLoading={deleteServer.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            deleteServer.mutate(toDelete, { onSettled: () => setToDelete(null) });
          }
        }}
      />
    </div>
  );
}
