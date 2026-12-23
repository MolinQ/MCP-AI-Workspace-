import type { FormEvent, ReactNode } from 'react';
import { Braces, ListChecks } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Textarea } from '@/shared/ui';
import type { SchemaFormController } from '../model/use-schema-form';
import { SchemaField } from './schema-field';

interface SchemaFormProps {
  form: SchemaFormController;
  onSubmit: (args: Record<string, unknown>) => void;
  actions: ReactNode;
}

export function SchemaForm({ form, onSubmit, actions }: SchemaFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const args = form.buildArguments();
    if (args) onSubmit(args);
  };

  const modeButton = (mode: 'form' | 'json', label: string, Icon: typeof Braces) => (
    <button
      type="button"
      aria-pressed={form.mode === mode}
      onClick={() => form.switchMode(mode)}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs',
        form.mode === mode
          ? 'bg-surface text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Arguments
        </h3>
        <div className="inline-flex rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Input mode">
          {modeButton('form', 'Form', ListChecks)}
          {modeButton('json', 'JSON', Braces)}
        </div>
      </div>

      {form.mode === 'form' ? (
        form.fields.length > 0 ? (
          <div className="flex flex-col gap-3">
            {form.fields.map((field) => (
              <SchemaField
                key={field.path}
                field={field}
                values={form.values}
                errors={form.errors}
                onChange={form.setValue}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">This tool takes no arguments.</p>
        )
      ) : (
        <div className="flex flex-col gap-1">
          <Textarea
            aria-label="Arguments JSON"
            aria-invalid={Boolean(form.jsonError)}
            value={form.json}
            onChange={(event) => form.setJson(event.target.value)}
            spellCheck={false}
            className="min-h-32 font-mono text-xs"
          />
          {form.jsonError && (
            <p className="text-[11px] font-medium text-danger">{form.jsonError}</p>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">{actions}</div>
    </form>
  );
}
