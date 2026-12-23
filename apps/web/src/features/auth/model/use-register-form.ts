import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  registerSchema,
  type RegisterInput,
  type RegisterPayload,
} from '@mcp-ai/shared';
import { applyServerErrors } from '@/shared/lib/apply-server-errors';
import { useRegister } from '../api/auth.queries';

const FIELDS = ['name', 'email', 'password'] as const;

export function useRegisterForm(onSuccess: () => void) {
  const registerAccount = useRegister();
  const form = useForm<RegisterInput, unknown, RegisterPayload>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      await registerAccount.mutateAsync(values);
      onSuccess();
    } catch (error) {
      applyServerErrors(error, form.setError, FIELDS);
    }
  });

  return {
    register: form.register,
    errors: form.formState.errors,
    serverError: form.formState.errors.root?.server?.message,
    isSubmitting: form.formState.isSubmitting,
    submit,
  };
}
