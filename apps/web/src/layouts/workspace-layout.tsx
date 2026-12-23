import type { ReactNode } from 'react';
import { Blocks } from 'lucide-react';
import type { User } from '@mcp-ai/shared';
import { UserMenu } from '@/features/auth';
import { RealtimeIndicator } from '@/features/realtime';
import { ThemeToggle } from '@/features/theme';
import { WorkspaceSwitcher } from '@/features/workspaces';

interface WorkspaceLayoutProps {
  user: User;
  workspaceId: string;
  children: ReactNode;
}

export function WorkspaceLayout({ user, workspaceId, children }: WorkspaceLayoutProps) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-3">
        <div className="flex items-center gap-2 font-semibold">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
            <Blocks aria-hidden="true" className="size-4" />
          </span>
          <h1 className="sr-only text-base lg:not-sr-only">MCP AI Workspace</h1>
        </div>
        <WorkspaceSwitcher activeId={workspaceId} />
        <div className="ml-auto flex items-center gap-1">
          <RealtimeIndicator />
          <ThemeToggle />
          <UserMenu user={user} />
        </div>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
