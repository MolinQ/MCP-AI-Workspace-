import { Alert, Button, PasswordField, TextField } from '@/shared/ui';
import { useLoginForm } from '../model/use-login-form';

interface LoginFormProps {
  onSuccess: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { register, errors, serverError, isSubmitting, submit } =
    useLoginForm(onSuccess);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {serverError && <Alert tone="danger">{serverError}</Alert>}
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        spellCheck={false}
        enterKeyHint="next"
        required
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        enterKeyHint="done"
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" size="lg" isLoading={isSubmitting}>
        Sign in
      </Button>
    </form>
  );
}
