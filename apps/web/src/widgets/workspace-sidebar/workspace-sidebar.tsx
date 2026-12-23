import type { SidebarTab } from '@mcp-ai/shared';
import { ConversationList } from '@/features/chat';
import { ServerPanel, useServers } from '@/features/mcp-servers';
import { ToolExplorer, useTools } from '@/features/tool-explorer';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { Badge, ErrorBoundary, TabPanel, Tabs, type TabItem } from '@/shared/ui';

const ID_PREFIX = 'sidebar';

interface WorkspaceSidebarProps {
  workspaceId: string;
  conversationId: string | undefined;
}

export function WorkspaceSidebar({ workspaceId, conversationId }: WorkspaceSidebarProps) {
  const tab = useWorkspaceUi((state) => state.sidebarTab);
  const setTab = useWorkspaceUi((state) => state.setSidebarTab);
  const servers = useServers();
  const tools = useTools();
  const connected = servers.data?.filter((server) => server.status === 'connected').length ?? 0;
  const hasErrors = servers.data?.some((server) => server.status === 'error') ?? false;

  const tabs: TabItem<SidebarTab>[] = [
    { id: 'chats', label: 'Chats' },
    {
      id: 'servers',
      label: 'Servers',
      badge: servers.data ? (
        <Badge tone={hasErrors ? 'danger' : 'neutral'}>
          {connected}/{servers.data.length}
        </Badge>
      ) : undefined,
    },
    {
      id: 'tools',
      label: 'Tools',
      badge: tools.data ? <Badge>{tools.data.length}</Badge> : undefined,
    },
  ];

  return (
    <aside aria-label="Workspace navigation" className="flex h-full flex-col bg-surface">
      <Tabs label="Sidebar sections" idPrefix={ID_PREFIX} tabs={tabs} value={tab} onChange={setTab} />
      <TabPanel idPrefix={ID_PREFIX} id="chats" value={tab}>
        <ErrorBoundary name="Conversations">
          <ConversationList workspaceId={workspaceId} activeConversationId={conversationId} />
        </ErrorBoundary>
      </TabPanel>
      <TabPanel idPrefix={ID_PREFIX} id="servers" value={tab}>
        <ErrorBoundary name="Servers">
          <ServerPanel />
        </ErrorBoundary>
      </TabPanel>
      <TabPanel idPrefix={ID_PREFIX} id="tools" value={tab}>
        <ErrorBoundary name="Tool explorer">
          <ToolExplorer />
        </ErrorBoundary>
      </TabPanel>
    </aside>
  );
}
