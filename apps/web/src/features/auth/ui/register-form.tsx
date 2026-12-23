import { Alert, Button, PasswordField, TextField } from '@/shared/ui';
import { useRegisterForm } from '../model/use-register-form';

interface RegisterFormProps {
  onSuccess: () => void;
}

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  const { register, errors, serverError, isSubmitting, submit } =
    useRegisterForm(onSuccess);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {serverError && <Alert tone="danger">{serverError}</Alert>}
      <TextField
        label="Name"
        autoComplete="name"
        enterKeyHint="next"
        required
        error={errors.name?.message}
        {...register('name')}
      />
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
        autoComplete="new-password"
        enterKeyHint="done"
        required
        hint="At least 8 characters"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" size="lg" isLoading={isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
