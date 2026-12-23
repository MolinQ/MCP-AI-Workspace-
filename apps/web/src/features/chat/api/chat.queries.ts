import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ConversationDto, LlmSelection } from '@mcp-ai/shared';
import {
  upsertConversation,
  upsertMessage,
  upsertRun,
} from '@/shared/api/cache-updaters';
import { queryKeys } from '@/shared/api/query-keys';
import { chatService } from './chat.service';

const LLM_PROVIDERS_INTERVAL_MS = 30_000;

function notifyError(title: string) {
  return (error: Error) => toast.error(title, { description: error.message });
}

export function useConversations(workspaceId: string, search: string) {
  return useQuery({
    queryKey: queryKeys.conversations(workspaceId, search),
    queryFn: ({ signal }) => chatService.listConversations(workspaceId, search, signal),
    placeholderData: keepPreviousData,
  });
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.conversation(conversationId ?? ''),
    queryFn: ({ signal }) => chatService.getConversation(conversationId ?? '', signal),
    enabled: Boolean(conversationId),
  });
}

export function useCreateConversation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => chatService.createConversation(workspaceId),
    onSuccess: (conversation) => {
      queryClient.setQueryData<ConversationDto[]>(
        queryKeys.conversations(workspaceId, ''),
        (current) => [conversation, ...(current ?? [])],
      );
      queryClient.setQueryData(queryKeys.conversation(conversation.id), {
        conversation,
        messages: [],
        runs: [],
        executions: [],
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.conversationsRoot(workspaceId),
      });
    },
    onError: notifyError('Could not create a conversation'),
  });
}

export function useRenameConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { id: string; title: string }) =>
      chatService.renameConversation(variables.id, variables.title),
    onSuccess: (conversation) => upsertConversation(queryClient, conversation),
    onError: notifyError('Could not rename the conversation'),
  });
}

export function useDeleteConversation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => chatService.deleteConversation(id),
    onSuccess: (_, id) => {
      queryClient.setQueriesData<ConversationDto[]>(
        { queryKey: queryKeys.conversationsRoot(workspaceId) },
        (current) => current?.filter((conversation) => conversation.id !== id),
      );
      queryClient.removeQueries({ queryKey: queryKeys.conversation(id) });
    },
    onError: notifyError('Could not delete the conversation'),
  });
}

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { content: string; llm: LlmSelection | null }) =>
      chatService.sendMessage(conversationId, variables.content, variables.llm),
    onSuccess: ({ message, run }) => {
      upsertMessage(queryClient, message);
      upsertRun(queryClient, run);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.conversation(conversationId),
      });
    },
  });
}

export function useCancelRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (runId: string) => chatService.cancelRun(runId),
    onSuccess: (run) => upsertRun(queryClient, run),
    onError: notifyError('Could not stop the assistant'),
  });
}

export function useRetryRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { runId: string; llm: LlmSelection | null }) =>
      chatService.retryRun(variables.runId, variables.llm),
    onSuccess: (run) => {
      upsertRun(queryClient, run);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.conversation(run.conversationId),
      });
    },
    onError: notifyError('Could not retry'),
  });
}

export function useLlmProviders() {
  return useQuery({
    queryKey: queryKeys.llmProviders,
    queryFn: ({ signal }) => chatService.llmProviders(signal),
    refetchInterval: LLM_PROVIDERS_INTERVAL_MS,
    retry: false,
  });
}
