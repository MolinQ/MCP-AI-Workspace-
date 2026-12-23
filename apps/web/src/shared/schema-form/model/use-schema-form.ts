import { useCallback, useMemo, useState } from 'react';
import {
  describeSchema,
  initialValues,
  toArguments,
  type FormErrors,
  type FormValue,
  type FormValues,
  type JsonSchema,
} from './json-schema';

export type ArgumentsMode = 'form' | 'json';

export function useSchemaForm(schema: JsonSchema | null | undefined) {
  const fields = useMemo(() => describeSchema(schema), [schema]);
  const [values, setValues] = useState<FormValues>(() => initialValues(fields));
  const [errors, setErrors] = useState<FormErrors>({});
  const [mode, setMode] = useState<ArgumentsMode>(fields.length > 0 ? 'form' : 'json');
  const [json, setJson] = useState('{}');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const setValue = useCallback((path: string, value: FormValue) => {
    setValues((current) => ({ ...current, [path]: value }));
    setErrors((current) => {
      if (!current[path]) return current;
      const next = { ...current };
      delete next[path];
      return next;
    });
  }, []);

  const switchMode = useCallback(
    (next: ArgumentsMode) => {
      if (next === mode) return;
      if (next === 'json') {
        setJson(JSON.stringify(toArguments(fields, values).args, null, 2));
        setJsonError(null);
      } else {
        try {
          setValues(initialValues(fields, JSON.parse(json) as Record<string, unknown>));
        } catch {
          setValues(initialValues(fields));
        }
        setErrors({});
      }
      setMode(next);
    },
    [fields, json, mode, values],
  );

  const reset = useCallback(() => {
    setValues(initialValues(fields));
    setErrors({});
    setJson('{}');
    setJsonError(null);
  }, [fields]);

  const buildArguments = useCallback((): Record<string, unknown> | null => {
    if (mode === 'json') {
      try {
        const parsed: unknown = JSON.parse(json || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setJsonError('Arguments must be a JSON object');
          return null;
        }
        setJsonError(null);
        return parsed as Record<string, unknown>;
      } catch {
        setJsonError('Enter valid JSON');
        return null;
      }
    }
    const result = toArguments(fields, values);
    setErrors(result.errors);
    return Object.keys(result.errors).length === 0 ? result.args : null;
  }, [fields, json, mode, values]);

  return {
    fields,
    values,
    errors,
    mode,
    json,
    jsonError,
    setValue,
    setJson,
    switchMode,
    reset,
    buildArguments,
  };
}

export type SchemaFormController = ReturnType<typeof useSchemaForm>;
