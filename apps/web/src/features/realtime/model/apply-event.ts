import type { QueryClient } from '@tanstack/react-query';
import type { WorkspaceEvent } from '@mcp-ai/shared';
import {
  removeServer,
  upsertConversation,
  upsertExecution,
  upsertMessage,
  upsertRun,
  upsertServer,
} from '@/shared/api/cache-updaters';
import { queryKeys } from '@/shared/api/query-keys';
import { useRealtimeStore } from '@/shared/model/realtime.store';

function refreshCatalog(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.tools });
  void queryClient.invalidateQueries({ queryKey: queryKeys.resources });
}

export function applyEvent(queryClient: QueryClient, event: WorkspaceEvent) {
  const realtime = useRealtimeStore.getState();

  switch (event.type) {
    case 'server.updated':
      upsertServer(queryClient, event.server);
      refreshCatalog(queryClient);
      return;
    case 'server.removed':
      removeServer(queryClient, event.serverId);
      refreshCatalog(queryClient);
      return;
    case 'execution.updated':
      upsertExecution(queryClient, event.execution);
      return;
    case 'run.updated':
      upsertRun(queryClient, event.run);
      return;
    case 'message.created':
      if (event.message.status === 'streaming') {
        realtime.startMessage(event.message.id);
      }
      upsertMessage(queryClient, event.message);
      return;
    case 'message.updated':
      upsertMessage(queryClient, event.message);
      if (event.message.status !== 'streaming') {
        realtime.finishMessage(event.message.id);
      }
      return;
    case 'message.delta':
      realtime.appendDelta(event.messageId, event.delta);
      return;
    case 'conversation.updated':
      upsertConversation(queryClient, event.conversation);
      return;
  }
}
