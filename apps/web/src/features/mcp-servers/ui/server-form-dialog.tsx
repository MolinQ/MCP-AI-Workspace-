import { useId } from 'react';
import type { McpServerDto } from '@mcp-ai/shared';
import { Alert, Button, Checkbox, Dialog, Select, TextField, Textarea } from '@/shared/ui';
import { SERVER_PRESETS } from '../model/server-form';
import { useServerForm } from '../model/use-server-form';

interface ServerFormDialogProps {
  open: boolean;
  server: McpServerDto | null;
  onClose: () => void;
}

function ServerForm({ server, onClose }: { server: McpServerDto | null; onClose: () => void }) {
  const { register, errors, transport, serverError, isSubmitting, submit, applyPreset } =
    useServerForm(server, onClose);
  const ids = { transport: useId(), args: useId(), env: useId(), headers: useId(), enabled: useId() };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {serverError && <Alert tone="danger">{serverError}</Alert>}

      {!server && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Presets:
          {SERVER_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset.values)}
              className="cursor-pointer rounded-md border border-border px-2 py-1 hover:bg-surface-hover hover:text-foreground"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <TextField
        label="Name"
        autoComplete="off"
        autoFocus
        required
        error={errors.name?.message}
        {...register('name')}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={ids.transport} className="text-sm font-medium">
          Transport
        </label>
        <Select id={ids.transport} {...register('transport')}>
          <option value="http">Streamable HTTP (falls back to SSE)</option>
          <option value="stdio">stdio (local process)</option>
        </Select>
      </div>

      {transport === 'http' ? (
        <>
          <TextField
            label="URL"
            type="url"
            spellCheck={false}
            placeholder="http://localhost:4100/mcp"
            required
            error={errors.url?.message}
            {...register('url')}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.headers} className="text-sm font-medium">
              Headers <span className="font-normal text-muted-foreground">(one per line, Name: value)</span>
            </label>
            <Textarea
              id={ids.headers}
              spellCheck={false}
              className="font-mono text-xs"
              placeholder="Authorization: Bearer …"
              aria-invalid={Boolean(errors.headersText)}
              {...register('headersText')}
            />
            {errors.headersText && (
              <p className="text-xs font-medium text-danger">{errors.headersText.message}</p>
            )}
          </div>
        </>
      ) : (
        <>
          <TextField
            label="Command"
            spellCheck={false}
            placeholder="npx"
            hint="Allowed: npx, node, uvx, python, docker, tsx"
            required
            error={errors.command?.message}
            {...register('command')}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.args} className="text-sm font-medium">
              Arguments <span className="font-normal text-muted-foreground">(one per line)</span>
            </label>
            <Textarea id={ids.args} spellCheck={false} className="font-mono text-xs" {...register('argsText')} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.env} className="text-sm font-medium">
              Environment <span className="font-normal text-muted-foreground">(KEY=value per line)</span>
            </label>
            <Textarea
              id={ids.env}
              spellCheck={false}
              className="font-mono text-xs"
              aria-invalid={Boolean(errors.envText)}
              {...register('envText')}
            />
            {errors.envText && (
              <p className="text-xs font-medium text-danger">{errors.envText.message}</p>
            )}
          </div>
        </>
      )}

      <label htmlFor={ids.enabled} className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <Checkbox id={ids.enabled} {...register('enabled')} />
        Connect automatically
      </label>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {server ? 'Save changes' : 'Add server'}
        </Button>
      </div>
    </form>
  );
}

export function ServerFormDialog({ open, server, onClose }: ServerFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={server ? `Edit ${server.name}` : 'Add MCP server'}
      description="Connect a local process over stdio or a remote server over HTTP."
    >
      <ServerForm server={server} onClose={onClose} />
    </Dialog>
  );
}
