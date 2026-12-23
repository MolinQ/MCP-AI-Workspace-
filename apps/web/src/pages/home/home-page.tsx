import { Navigate } from 'react-router';
import { useWorkspaces } from '@/features/workspaces';
import { workspacePath } from '@/shared/config/paths';
import { Alert, Button, FullScreenLoader } from '@/shared/ui';

export function HomePage() {
  const workspaces = useWorkspaces();

  if (workspaces.isPending) return <FullScreenLoader label="Loading workspaces" />;

  const first = workspaces.data?.[0];
  if (first) return <Navigate to={workspacePath(first.id)} replace />;

  return (
    <div className="mx-auto flex h-full max-w-sm flex-col justify-center gap-3 px-4">
      <Alert tone="danger">
        {workspaces.error?.message ?? 'Could not load your workspaces.'}
      </Alert>
      <Button variant="secondary" onClick={() => workspaces.refetch()}>
        Try again
      </Button>
    </div>
  );
}
