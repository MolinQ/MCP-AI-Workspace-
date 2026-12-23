import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { WorkspaceDto } from '@mcp-ai/shared';
import { workspacePath } from '@/shared/config/paths';
import { Button, ConfirmDialog, Dialog, IconButton, Select, TextField } from '@/shared/ui';
import {
  useCreateWorkspace,
  useDeleteWorkspace,
  useUpdateWorkspace,
  useWorkspaces,
} from '../api/workspace.queries';

type NameDialog = { mode: 'create' } | { mode: 'rename'; workspace: WorkspaceDto } | null;

function WorkspaceNameForm({
  initialName,
  submitLabel,
  isLoading,
  onSubmit,
}: {
  initialName: string;
  submitLabel: string;
  isLoading: boolean;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Name is required');
      return;
    }
    onSubmit(trimmed);
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Workspace name"
        value={name}
        maxLength={48}
        autoFocus
        required
        error={error}
        onChange={(event) => {
          setName(event.target.value);
          setError(undefined);
        }}
      />
      <div className="flex justify-end">
        <Button type="submit" isLoading={isLoading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function WorkspaceSwitcher({ activeId }: { activeId: string }) {
  const navigate = useNavigate();
  const workspaces = useWorkspaces();
  const create = useCreateWorkspace();
  const update = useUpdateWorkspace();
  const remove = useDeleteWorkspace();
  const [dialog, setDialog] = useState<NameDialog>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const active = workspaces.data?.find((workspace) => workspace.id === activeId);
  const canDelete = (workspaces.data?.length ?? 0) > 1;

  return (
    <div className="flex items-center gap-1">
      <Select
        aria-label="Active workspace"
        className="h-8 max-w-48 text-xs"
        value={activeId}
        onChange={(event) => navigate(workspacePath(event.target.value))}
      >
        {workspaces.data?.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </Select>
      <IconButton icon={Plus} label="New workspace" onClick={() => setDialog({ mode: 'create' })} />
      {active && (
        <IconButton
          icon={Pencil}
          label="Rename workspace"
          onClick={() => setDialog({ mode: 'rename', workspace: active })}
        />
      )}
      {active && canDelete && (
        <IconButton icon={Trash2} label="Delete workspace" tone="danger" onClick={() => setConfirmDelete(true)} />
      )}

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.mode === 'rename' ? 'Rename workspace' : 'New workspace'}
        description="Each workspace keeps its own conversations and panel layout."
      >
        <WorkspaceNameForm
          initialName={dialog?.mode === 'rename' ? dialog.workspace.name : ''}
          submitLabel={dialog?.mode === 'rename' ? 'Save' : 'Create workspace'}
          isLoading={create.isPending || update.isPending}
          onSubmit={(name) => {
            if (dialog?.mode === 'rename') {
              update.mutate(
                { id: dialog.workspace.id, input: { name } },
                { onSuccess: () => setDialog(null) },
              );
            } else {
              create.mutate(
                { name },
                {
                  onSuccess: (workspace) => {
                    setDialog(null);
                    navigate(workspacePath(workspace.id));
                  },
                },
              );
            }
          }}
        />
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${active?.name ?? 'workspace'}?`}
        description="All conversations in this workspace will be permanently deleted."
        confirmLabel="Delete workspace"
        isLoading={remove.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          remove.mutate(activeId, {
            onSuccess: () => {
              setConfirmDelete(false);
              const next = workspaces.data?.find((workspace) => workspace.id !== activeId);
              navigate(next ? workspacePath(next.id) : '/');
            },
          })
        }
      />
    </div>
  );
}
