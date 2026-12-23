import { useEffect, useRef } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Group, Panel, Separator, type Layout } from 'react-resizable-panels';
import { MessagesSquare } from 'lucide-react';
import { useSession } from '@/features/auth';
import { ChatView, useCreateConversation } from '@/features/chat';
import { useRealtimeSync } from '@/features/realtime';
import { useLayoutPersistence, useWorkspaces } from '@/features/workspaces';
import { WorkspaceLayout } from '@/layouts/workspace-layout';
import { conversationPath, paths } from '@/shared/config/paths';
import { Button, EmptyState, ErrorBoundary, FullScreenLoader } from '@/shared/ui';
import { RightPanel } from '@/widgets/inspector-panel/right-panel';
import { WorkspaceSidebar } from '@/widgets/workspace-sidebar/workspace-sidebar';

const DEFAULT_LAYOUT: Layout = { sidebar: 24, chat: 46, details: 30 };

function NoConversation({ workspaceId }: { workspaceId: string }) {
  const navigate = useNavigate();
  const create = useCreateConversation(workspaceId);
  return (
    <div className="grid h-full place-items-center">
      <EmptyState
        icon={MessagesSquare}
        title="No conversation selected"
        description="Pick a conversation in the sidebar or start a new one."
        action={
          <Button
            size="sm"
            isLoading={create.isPending}
            onClick={() =>
              create.mutate(undefined, {
                onSuccess: (conversation) => navigate(conversationPath(workspaceId, conversation.id)),
              })
            }
          >
            New conversation
          </Button>
        }
      />
    </div>
  );
}

function Separatorline() {
  return (
    <Separator className="w-px bg-border transition-colors outline-none hover:bg-primary focus-visible:bg-primary data-[separator=active]:bg-primary" />
  );
}

export function WorkspacePage() {
  const { workspaceId = '', conversationId } = useParams();
  const navigate = useNavigate();
  const session = useSession();
  const workspaces = useWorkspaces();
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  const saveLayout = useLayoutPersistence(workspace);
  useRealtimeSync();

  const restoredWorkspaceId = useRef<string | null>(null);
  const savedConversationId = workspace?.layout.activeConversationId;

  useEffect(() => {
    if (!workspace) return;
    const isFirstVisit = restoredWorkspaceId.current !== workspace.id;
    restoredWorkspaceId.current = workspace.id;
    if (conversationId) {
      if (conversationId !== savedConversationId) {
        saveLayout({ activeConversationId: conversationId });
      }
    } else if (isFirstVisit && savedConversationId) {
      navigate(conversationPath(workspace.id, savedConversationId), { replace: true });
    }
  }, [conversationId, navigate, saveLayout, savedConversationId, workspace]);

  if (!session.data) return null;
  if (workspaces.isPending) return <FullScreenLoader label="Loading workspace" />;
  if (!workspace) return <Navigate to={paths.home} replace />;

  return (
    <WorkspaceLayout user={session.data} workspaceId={workspace.id}>
      <Group
        key={workspace.id}
        id={`workspace-${workspace.id}`}
        defaultLayout={workspace.layout.panels ?? DEFAULT_LAYOUT}
        onLayoutChanged={(layout, meta) => {
          if (meta.isUserInteraction) saveLayout({ panels: layout });
        }}
        className="h-full"
      >
        <Panel id="sidebar" minSize="220px" maxSize="40%">
          <WorkspaceSidebar workspaceId={workspace.id} conversationId={conversationId} />
        </Panel>
        <Separatorline />
        <Panel id="chat" minSize="320px">
          <ErrorBoundary name="Chat">
            {conversationId ? (
              <ChatView key={conversationId} conversationId={conversationId} />
            ) : (
              <NoConversation workspaceId={workspace.id} />
            )}
          </ErrorBoundary>
        </Panel>
        <Separatorline />
        <Panel id="details" minSize="260px" maxSize="50%">
          <RightPanel conversationId={conversationId} />
        </Panel>
      </Group>
    </WorkspaceLayout>
  );
}
