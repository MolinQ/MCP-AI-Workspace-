import { LogOut } from 'lucide-react';
import type { User } from '@mcp-ai/shared';
import { Button } from '@/shared/ui';
import { useLogout } from '../api/auth.queries';

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function UserMenu({ user }: { user: User }) {
  const logout = useLogout();

  return (
    <div className="flex items-center gap-2">
      <div
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary"
      >
        {getInitials(user.name)}
      </div>
      <div className="hidden min-w-0 flex-col leading-tight sm:flex">
        <span className="truncate text-sm font-medium">{user.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {user.email}
        </span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => logout.mutate()}
        isLoading={logout.isPending}
      >
        {!logout.isPending && <LogOut aria-hidden="true" className="size-4" />}
        <span className="sr-only">Sign out</span>
      </Button>
    </div>
  );
}
