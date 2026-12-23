import type { QueryClient } from '@tanstack/react-query';
import {
  ACTIVE_EXECUTION_STATUSES,
  ACTIVE_RUN_STATUSES,
  type ConversationDetailDto,
  type ConversationDto,
  type McpServerDto,
  type MessageDto,
  type RunDto,
  type ToolExecutionDto,
} from '@mcp-ai/shared';
import { queryKeys } from './query-keys';

function upsertById<T extends { id: string }>(items: T[], item: T, prepend = false) {
  const index = items.findIndex((candidate) => candidate.id === item.id);
  if (index === -1) return prepend ? [item, ...items] : [...items, item];
  const next = items.slice();
  next[index] = item;
  return next;
}

function upsertUnlessStale<T extends { id: string; status: string }>(
  items: T[],
  item: T,
  activeStatuses: readonly string[],
  prepend = false,
) {
  const current = items.find((candidate) => candidate.id === item.id);
  const isStale =
    current !== undefined &&
    !activeStatuses.includes(current.status) &&
    activeStatuses.includes(item.status);
  return isStale ? items : upsertById(items, item, prepend);
}

function updateDetail(
  queryClient: QueryClient,
  conversationId: string,
  update: (detail: ConversationDetailDto) => ConversationDetailDto,
) {
  queryClient.setQueryData<ConversationDetailDto>(
    queryKeys.conversation(conversationId),
    (detail) => (detail ? update(detail) : detail),
  );
}

export function upsertServer(queryClient: QueryClient, server: McpServerDto) {
  queryClient.setQueryData<McpServerDto[]>(queryKeys.servers, (servers) =>
    servers ? upsertById(servers, server) : servers,
  );
}

export function removeServer(queryClient: QueryClient, serverId: string) {
  queryClient.setQueryData<McpServerDto[]>(queryKeys.servers, (servers) =>
    servers?.filter((server) => server.id !== serverId),
  );
}

export function upsertExecution(
  queryClient: QueryClient,
  execution: ToolExecutionDto,
) {
  if (execution.conversationId) {
    updateDetail(queryClient, execution.conversationId, (detail) => ({
      ...detail,
      executions: upsertUnlessStale(
        detail.executions,
        execution,
        ACTIVE_EXECUTION_STATUSES,
      ),
    }));
  }
  if (execution.source === 'manual') {
    queryClient.setQueryData<ToolExecutionDto[]>(
      queryKeys.manualExecutions,
      (executions) =>
        upsertUnlessStale(
          executions ?? [],
          execution,
          ACTIVE_EXECUTION_STATUSES,
          true,
        ),
    );
  }
}

export function upsertMessage(queryClient: QueryClient, message: MessageDto) {
  updateDetail(queryClient, message.conversationId, (detail) => ({
    ...detail,
    messages: upsertById(detail.messages, message).sort((a, b) => a.seq - b.seq),
  }));
}

export function upsertRun(queryClient: QueryClient, run: RunDto) {
  updateDetail(queryClient, run.conversationId, (detail) => ({
    ...detail,
    runs: upsertUnlessStale(detail.runs, run, ACTIVE_RUN_STATUSES),
  }));
}

export function upsertConversation(
  queryClient: QueryClient,
  conversation: ConversationDto,
) {
  queryClient.setQueriesData<ConversationDto[]>(
    { queryKey: queryKeys.conversationsRoot(conversation.workspaceId) },
    (conversations) =>
      conversations
        ? upsertById(conversations, conversation).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt),
          )
        : conversations,
  );
  updateDetail(queryClient, conversation.id, (detail) => ({
    ...detail,
    conversation,
  }));
}
