import { Link, useNavigate } from 'react-router';
import { RegisterForm } from '@/features/auth';
import { AuthLayout } from '@/layouts/auth-layout';
import { paths } from '@/shared/config/paths';

export function RegisterPage() {
  const navigate = useNavigate();

  return (
    <AuthLayout
      title="Create account"
      description="Your servers, conversations and permissions stay private to your account."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={paths.login}
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm
        onSuccess={() => navigate(paths.home, { replace: true })}
      />
    </AuthLayout>
  );
}
