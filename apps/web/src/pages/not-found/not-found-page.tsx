import { Link } from 'react-router';
import { paths } from '@/shared/config/paths';

export function NotFoundPage() {
  return (
    <main className="grid h-full place-items-center p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="font-mono text-sm text-muted-foreground">404</p>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <Link
          to={paths.home}
          className="text-sm font-medium text-primary hover:underline"
        >
          Back to workspace
        </Link>
      </div>
    </main>
  );
}
