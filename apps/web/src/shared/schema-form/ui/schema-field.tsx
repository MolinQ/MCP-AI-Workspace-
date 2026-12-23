import { useId } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Checkbox, IconButton, Input, Select, Textarea } from '@/shared/ui';
import type {
  FieldDescriptor,
  FormErrors,
  FormValue,
  FormValues,
} from '../model/json-schema';

interface FieldProps {
  field: FieldDescriptor;
  values: FormValues;
  errors: FormErrors;
  onChange: (path: string, value: FormValue) => void;
}

function optionLabel(option: unknown) {
  return typeof option === 'string' ? option : JSON.stringify(option);
}

function inputProps(field: FieldDescriptor) {
  const { schema } = field;
  if (field.kind === 'number' || field.kind === 'integer') {
    return {
      inputMode: field.kind === 'integer' ? ('numeric' as const) : ('decimal' as const),
      placeholder: schema.minimum !== undefined && schema.maximum !== undefined
        ? `${schema.minimum} – ${schema.maximum}`
        : field.kind === 'integer' ? 'Whole number' : 'Number',
    };
  }
  if (schema.format === 'date') return { type: 'date' };
  if (schema.format === 'date-time') return { type: 'datetime-local' };
  if (schema.format === 'email') return { type: 'email', spellCheck: false };
  if (schema.format === 'uri' || schema.format === 'url') return { type: 'url', spellCheck: false };
  return { placeholder: schema.pattern ? `Pattern: ${schema.pattern}` : undefined };
}

function PrimitiveControl({
  field,
  id,
  value,
  invalid,
  describedBy,
  onValue,
}: {
  field: FieldDescriptor;
  id: string;
  value: FormValue | undefined;
  invalid: boolean;
  describedBy: string | undefined;
  onValue: (value: FormValue) => void;
}) {
  const common = {
    id,
    'aria-invalid': invalid,
    'aria-describedby': describedBy,
    'aria-required': field.required,
  };

  switch (field.kind) {
    case 'boolean':
      return (
        <Checkbox
          {...common}
          checked={value === true}
          onChange={(event) => onValue(event.target.checked)}
        />
      );
    case 'enum':
      return (
        <Select {...common} value={String(value ?? '')} onChange={(event) => onValue(event.target.value)}>
          <option value="">{field.required ? 'Select…' : 'Not set'}</option>
          {field.options.map((option, index) => (
            <option key={index} value={String(index)}>
              {optionLabel(option)}
            </option>
          ))}
        </Select>
      );
    case 'text':
    case 'json':
      return (
        <Textarea
          {...common}
          value={String(value ?? '')}
          spellCheck={field.kind === 'text'}
          className={cn(field.kind === 'json' && 'font-mono text-xs')}
          placeholder={field.kind === 'json' ? 'JSON value' : undefined}
          onChange={(event) => onValue(event.target.value)}
        />
      );
    default:
      return (
        <Input
          {...common}
          {...inputProps(field)}
          className="h-9"
          value={String(value ?? '')}
          onChange={(event) => onValue(event.target.value)}
        />
      );
  }
}

function ArrayControl({ field, values, errors, onChange }: FieldProps) {
  const items = (values[field.path] as string[] | undefined) ?? [];
  const item = field.item;
  if (!item) return null;

  const update = (next: string[]) => onChange(field.path, next);

  return (
    <div className="flex flex-col gap-1.5">
      {items.map((entry, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <div className="flex-1">
            <PrimitiveControl
              field={item}
              id={`${field.path}-${index}`}
              value={entry}
              invalid={Boolean(errors[field.path])}
              describedBy={undefined}
              onValue={(value) => update(items.map((current, i) => (i === index ? String(value) : current)))}
            />
          </div>
          <IconButton
            icon={X}
            label={`Remove item ${index + 1}`}
            onClick={() => update(items.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => update([...items, ''])}
        className="inline-flex w-fit cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs text-primary hover:bg-surface-hover"
      >
        <Plus aria-hidden="true" className="size-3.5" />
        Add item
      </button>
    </div>
  );
}

export function SchemaField({ field, values, errors, onChange }: FieldProps) {
  const id = useId();
  const error = errors[field.path];
  const descriptionId = field.description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  if (field.kind === 'object') {
    return (
      <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-3">
        <legend className="px-1 text-xs font-medium">
          {field.label}
          {field.required && <span className="text-danger"> *</span>}
        </legend>
        {field.description && (
          <p className="-mt-1 text-xs text-muted-foreground">{field.description}</p>
        )}
        {field.children.map((child) => (
          <SchemaField key={child.path} field={child} values={values} errors={errors} onChange={onChange} />
        ))}
      </fieldset>
    );
  }

  const isBoolean = field.kind === 'boolean';

  return (
    <div className={cn('flex gap-1.5', isBoolean ? 'flex-row-reverse items-center justify-end' : 'flex-col')}>
      <label htmlFor={id} className="flex items-baseline gap-1.5 text-xs font-medium">
        {field.label}
        {field.required && <span className="text-danger" aria-hidden="true">*</span>}
        <span className="font-mono text-[10px] font-normal text-muted-foreground">
          {field.kind === 'array' ? `${field.item?.kind ?? ''}[]` : field.kind}
        </span>
      </label>
      {field.kind === 'array' ? (
        <ArrayControl field={field} values={values} errors={errors} onChange={onChange} />
      ) : (
        <PrimitiveControl
          field={field}
          id={id}
          value={values[field.path]}
          invalid={Boolean(error)}
          describedBy={describedBy}
          onValue={(value) => onChange(field.path, value)}
        />
      )}
      {field.description && !isBoolean && (
        <p id={descriptionId} className="text-[11px] text-muted-foreground">
          {field.description}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[11px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
