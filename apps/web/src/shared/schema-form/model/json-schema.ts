export interface JsonSchema {
  type?: string | string[];
  title?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  format?: string;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
}

export type FieldKind =
  | 'string'
  | 'text'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'enum'
  | 'array'
  | 'object'
  | 'json';

export interface FieldDescriptor {
  name: string;
  path: string;
  label: string;
  description: string | null;
  required: boolean;
  kind: FieldKind;
  schema: JsonSchema;
  options: unknown[];
  children: FieldDescriptor[];
  item: FieldDescriptor | null;
}

export type FormValue = string | boolean | string[];
export type FormValues = Record<string, FormValue>;
export type FormErrors = Record<string, string>;

const MAX_DEPTH = 3;
const LONG_TEXT_THRESHOLD = 200;
const PRIMITIVE_KINDS: FieldKind[] = ['string', 'text', 'number', 'integer', 'boolean', 'enum'];

function humanize(name: string) {
  const spaced = name.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function unwrapNullable(schema: JsonSchema): JsonSchema {
  const variants = schema.anyOf ?? schema.oneOf;
  if (variants) {
    const nonNull = variants.filter((variant) => variant.type !== 'null');
    if (nonNull.length === 1 && nonNull[0]) {
      return { ...nonNull[0], description: schema.description ?? nonNull[0].description, default: schema.default ?? nonNull[0].default };
    }
  }
  if (Array.isArray(schema.type)) {
    const types = schema.type.filter((type) => type !== 'null');
    return { ...schema, type: types.length === 1 ? types[0] : types };
  }
  return schema;
}

function resolveKind(schema: JsonSchema, depth: number): FieldKind {
  if (schema.enum && schema.enum.length > 0) return 'enum';
  if (schema.const !== undefined) return 'enum';
  switch (schema.type) {
    case 'string':
      return (schema.maxLength ?? 0) > LONG_TEXT_THRESHOLD ? 'text' : 'string';
    case 'number':
      return 'number';
    case 'integer':
      return 'integer';
    case 'boolean':
      return 'boolean';
    case 'object':
      return schema.properties && depth < MAX_DEPTH ? 'object' : 'json';
    case 'array': {
      const item = schema.items ? unwrapNullable(schema.items) : null;
      return item && PRIMITIVE_KINDS.includes(resolveKind(item, depth + 1)) ? 'array' : 'json';
    }
    default:
      return 'json';
  }
}

function describeField(
  name: string,
  rawSchema: JsonSchema,
  required: boolean,
  parentPath: string,
  depth: number,
): FieldDescriptor {
  const schema = unwrapNullable(rawSchema);
  const path = parentPath ? `${parentPath}.${name}` : name;
  const kind = resolveKind(schema, depth);
  const requiredChildren = new Set(schema.required ?? []);

  return {
    name,
    path,
    label: schema.title ?? humanize(name),
    description: schema.description ?? null,
    required,
    kind,
    schema,
    options: schema.enum ?? (schema.const !== undefined ? [schema.const] : []),
    children:
      kind === 'object'
        ? Object.entries(schema.properties ?? {}).map(([childName, childSchema]) =>
            describeField(childName, childSchema, requiredChildren.has(childName), path, depth + 1),
          )
        : [],
    item:
      kind === 'array' && schema.items
        ? describeField('item', schema.items, true, path, depth + 1)
        : null,
  };
}

export function describeSchema(schema: JsonSchema | null | undefined): FieldDescriptor[] {
  if (!schema?.properties) return [];
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties).map(([name, property]) =>
    describeField(name, property, required.has(name), '', 0),
  );
}

function primitiveToFormValue(field: FieldDescriptor, value: unknown): FormValue {
  if (field.kind === 'boolean') return value === true;
  if (field.kind === 'enum') {
    const index = field.options.findIndex((option) => option === value);
    return index === -1 ? '' : String(index);
  }
  if (field.kind === 'json') {
    return value === undefined ? '' : JSON.stringify(value, null, 2);
  }
  return value === undefined || value === null ? '' : String(value);
}

export function initialValues(
  fields: FieldDescriptor[],
  source: Record<string, unknown> = {},
): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    const value = source[field.name] ?? field.schema.default;
    if (field.kind === 'object') {
      Object.assign(
        values,
        initialValues(field.children, (value as Record<string, unknown>) ?? {}),
      );
    } else if (field.kind === 'array' && field.item) {
      const item = field.item;
      values[field.path] = Array.isArray(value)
        ? value.map((entry) => primitiveToFormValue(item, entry) as string)
        : [];
    } else {
      values[field.path] = primitiveToFormValue(field, value);
    }
  }
  return values;
}

function isEmpty(value: FormValue | undefined) {
  return value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
}

function checkRange(schema: JsonSchema, value: number): string | null {
  if (schema.minimum !== undefined && value < schema.minimum) return `Must be ≥ ${schema.minimum}`;
  if (schema.maximum !== undefined && value > schema.maximum) return `Must be ≤ ${schema.maximum}`;
  if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
    return `Must be > ${schema.exclusiveMinimum}`;
  }
  if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
    return `Must be < ${schema.exclusiveMaximum}`;
  }
  return null;
}

type Converted = { ok: true; value: unknown } | { ok: false; error: string };

function convertPrimitive(field: FieldDescriptor, raw: FormValue): Converted {
  const { schema } = field;
  switch (field.kind) {
    case 'boolean':
      return { ok: true, value: raw === true };
    case 'enum': {
      const option = field.options[Number(raw)];
      return option === undefined ? { ok: false, error: 'Choose a value' } : { ok: true, value: option };
    }
    case 'number':
    case 'integer': {
      const number = Number(raw);
      if (typeof raw !== 'string' || raw.trim() === '' || Number.isNaN(number)) {
        return { ok: false, error: 'Enter a number' };
      }
      if (field.kind === 'integer' && !Number.isInteger(number)) {
        return { ok: false, error: 'Enter a whole number' };
      }
      const rangeError = checkRange(schema, number);
      return rangeError ? { ok: false, error: rangeError } : { ok: true, value: number };
    }
    case 'json': {
      try {
        return { ok: true, value: JSON.parse(String(raw)) };
      } catch {
        return { ok: false, error: 'Enter valid JSON' };
      }
    }
    default: {
      const text = String(raw);
      if (schema.minLength !== undefined && text.length < schema.minLength) {
        return { ok: false, error: `At least ${schema.minLength} characters` };
      }
      if (schema.maxLength !== undefined && text.length > schema.maxLength) {
        return { ok: false, error: `At most ${schema.maxLength} characters` };
      }
      if (schema.pattern && !new RegExp(schema.pattern, 'u').test(text)) {
        return { ok: false, error: `Must match ${schema.pattern}` };
      }
      return { ok: true, value: text };
    }
  }
}

function collect(
  fields: FieldDescriptor[],
  values: FormValues,
  errors: FormErrors,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const field of fields) {
    if (field.kind === 'object') {
      const nested = collect(field.children, values, errors);
      if (Object.keys(nested).length > 0 || field.required) result[field.name] = nested;
      continue;
    }

    const raw = values[field.path];

    if (field.kind === 'array' && field.item) {
      const item = field.item;
      const entries = (Array.isArray(raw) ? raw : []).filter((entry) => entry !== '');
      if (entries.length === 0 && !field.required) continue;
      const converted = entries.map((entry) => convertPrimitive(item, entry));
      const failed = converted.find((entry) => !entry.ok);
      if (failed && !failed.ok) {
        errors[field.path] = failed.error;
        continue;
      }
      if (field.schema.minItems !== undefined && entries.length < field.schema.minItems) {
        errors[field.path] = `Add at least ${field.schema.minItems} items`;
        continue;
      }
      result[field.name] = converted.map((entry) => (entry.ok ? entry.value : null));
      continue;
    }

    if (field.kind !== 'boolean' && isEmpty(raw)) {
      if (field.required) errors[field.path] = 'Required';
      continue;
    }
    const converted = convertPrimitive(field, raw ?? '');
    if (converted.ok) result[field.name] = converted.value;
    else errors[field.path] = converted.error;
  }

  return result;
}

export function toArguments(
  fields: FieldDescriptor[],
  values: FormValues,
): { args: Record<string, unknown>; errors: FormErrors } {
  const errors: FormErrors = {};
  const args = collect(fields, values, errors);
  return { args, errors };
}
