import { Link, useLocation, useNavigate } from 'react-router';
import { LoginForm } from '@/features/auth';
import { AuthLayout } from '@/layouts/auth-layout';
import { paths, type RedirectState } from '@/shared/config/paths';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as RedirectState | null)?.from ?? paths.home;

  return (
    <AuthLayout
      title="Sign in"
      description="Connect MCP servers and work with them through an AI agent."
      footer={
        <>
          No account yet?{' '}
          <Link
            to={paths.register}
            className="font-medium text-primary hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <LoginForm onSuccess={() => navigate(redirectTo, { replace: true })} />
    </AuthLayout>
  );
}
