import { useForm } from 'react-hook-form';
import type { McpServerDto } from '@mcp-ai/shared';
import { applyServerErrors } from '@/shared/lib/apply-server-errors';
import { useSaveServer } from '../api/server.queries';
import {
  EMPTY_SERVER_FORM,
  formValuesToPayload,
  serverToFormValues,
  type ServerFormValues,
} from './server-form';

const SERVER_FIELDS = ['name', 'command', 'url'] as const;

export function useServerForm(server: McpServerDto | null, onSaved: () => void) {
  const save = useSaveServer(server?.id ?? null);
  const form = useForm<ServerFormValues>({
    defaultValues: server ? serverToFormValues(server) : EMPTY_SERVER_FORM,
    mode: 'onTouched',
  });

  const submit = form.handleSubmit(async (values) => {
    const result = formValuesToPayload(values);
    if (!result.ok) {
      result.errors.forEach((error, index) =>
        form.setError(error.field, { message: error.message }, { shouldFocus: index === 0 }),
      );
      return;
    }
    try {
      await save.mutateAsync(result.payload);
      onSaved();
    } catch (error) {
      applyServerErrors(error, form.setError, SERVER_FIELDS);
    }
  });

  const applyPreset = (values: Partial<ServerFormValues>) =>
    form.reset({ ...EMPTY_SERVER_FORM, ...values });

  return {
    register: form.register,
    errors: form.formState.errors,
    transport: form.watch('transport'),
    serverError: form.formState.errors.root?.server?.message,
    isSubmitting: form.formState.isSubmitting,
    submit,
    applyPreset,
  };
}
