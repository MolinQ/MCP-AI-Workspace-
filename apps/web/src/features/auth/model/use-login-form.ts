import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput, type LoginPayload } from '@mcp-ai/shared';
import { applyServerErrors } from '@/shared/lib/apply-server-errors';
import { useLogin } from '../api/auth.queries';

const FIELDS = ['email', 'password'] as const;

export function useLoginForm(onSuccess: () => void) {
  const login = useLogin();
  const form = useForm<LoginInput, unknown, LoginPayload>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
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
