import { MousePointerClick, X } from 'lucide-react';
import type { InspectorTab } from '@mcp-ai/shared';
import { useConversation } from '@/features/chat';
import { Timeline } from '@/features/timeline';
import { ResourceViewer, ToolDetails } from '@/features/tool-explorer';
import { useWorkspaceUi } from '@/shared/model/workspace-ui.store';
import { EmptyState, ErrorBoundary, IconButton, TabPanel, Tabs, type TabItem } from '@/shared/ui';
import { ExecutionInspector } from './execution-inspector';

const ID_PREFIX = 'right-panel';
const TABS: TabItem<InspectorTab>[] = [
  { id: 'timeline', label: 'Timeline' },
  { id: 'inspector', label: 'Inspector' },
];

function InspectorContent() {
  const selection = useWorkspaceUi((state) => state.selection);
  const clear = useWorkspaceUi((state) => state.clearSelection);

  if (!selection) {
    return (
      <EmptyState
        icon={MousePointerClick}
        title="Nothing selected"
        description="Pick a tool or resource in the explorer, or open a tool call from the chat or the timeline."
      />
    );
  }

  const key =
    selection.type === 'tool'
      ? `${selection.serverId}:${selection.toolName}`
      : selection.type === 'resource'
        ? `${selection.serverId}:${selection.uri}`
        : selection.executionId;

  return (
    <div className="relative p-4">
      <IconButton icon={X} label="Clear selection" onClick={clear} className="absolute top-3 right-3" />
      <ErrorBoundary key={key} name="Inspector">
        {selection.type === 'tool' && (
          <ToolDetails serverId={selection.serverId} toolName={selection.toolName} />
        )}
        {selection.type === 'resource' && (
          <ResourceViewer serverId={selection.serverId} uri={selection.uri} />
        )}
        {selection.type === 'execution' && (
          <ExecutionInspector executionId={selection.executionId} conversationId={selection.conversationId} />
        )}
      </ErrorBoundary>
    </div>
  );
}

export function RightPanel({ conversationId }: { conversationId: string | undefined }) {
  const tab = useWorkspaceUi((state) => state.rightTab);
  const setTab = useWorkspaceUi((state) => state.setRightTab);
  const detail = useConversation(conversationId);

  return (
    <aside aria-label="Execution details" className="flex h-full flex-col bg-surface">
      <Tabs label="Details" idPrefix={ID_PREFIX} tabs={TABS} value={tab} onChange={setTab} />
      <TabPanel idPrefix={ID_PREFIX} id="timeline" value={tab} className="overflow-y-auto">
        <ErrorBoundary name="Timeline">
          {conversationId ? (
            <Timeline detail={detail.data} />
          ) : (
            <EmptyState
              icon={MousePointerClick}
              title="No conversation open"
              description="Open a conversation to see its execution timeline."
            />
          )}
        </ErrorBoundary>
      </TabPanel>
      <TabPanel idPrefix={ID_PREFIX} id="inspector" value={tab} className="overflow-y-auto">
        <InspectorContent />
      </TabPanel>
    </aside>
  );
}
