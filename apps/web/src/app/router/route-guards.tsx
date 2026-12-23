import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '@/features/auth';
import { Alert, Button, FullScreenLoader } from '@/shared/ui';
import { paths, type RedirectState } from '@/shared/config/paths';

function SessionError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex h-full max-w-sm flex-col justify-center gap-3 px-4">
      <Alert tone="danger">
        We couldn't verify your session. The server may be unavailable.
      </Alert>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function RequireAuth() {
  const location = useLocation();
  const session = useSession();

  if (session.isPending) {
    return <FullScreenLoader label="Checking session" />;
  }

  if (session.isError) {
    return <SessionError onRetry={() => session.refetch()} />;
  }

  if (!session.data) {
    const state: RedirectState = {
      from: `${location.pathname}${location.search}`,
    };
    return <Navigate to={paths.login} state={state} replace />;
  }

  return <Outlet />;
}

export function RequireGuest() {
  const session = useSession();

  if (session.isPending) {
    return <FullScreenLoader label="Checking session" />;
  }

  if (session.data) {
    return <Navigate to={paths.home} replace />;
  }

  return <Outlet />;
}
