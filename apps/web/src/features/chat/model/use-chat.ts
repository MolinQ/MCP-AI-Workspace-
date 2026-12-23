import { useCallback, useMemo } from 'react';
import { useCancelRun, useConversation, useRetryRun, useSendMessage } from '../api/chat.queries';
import { buildChatItems, findActiveRun } from './build-chat-items';
import { useLlmSelection } from './use-llm-selection';

export function useChat(conversationId: string) {
  const detail = useConversation(conversationId);
  const send = useSendMessage(conversationId);
  const cancel = useCancelRun();
  const retry = useRetryRun();
  const llm = useLlmSelection();
  const { selection } = llm;
  const { mutateAsync } = send;

  const items = useMemo(
    () => (detail.data ? buildChatItems(detail.data) : []),
    [detail.data],
  );
  const activeRun = findActiveRun(detail.data);
  const sendMessage = useCallback(
    (content: string) => mutateAsync({ content, llm: selection }),
    [mutateAsync, selection],
  );

  return {
    detail,
    llm,
    items,
    activeRun,
    isBusy: Boolean(activeRun) || send.isPending,
    sendMessage,
    stop: () => {
      if (activeRun) cancel.mutate(activeRun.id);
    },
    isStopping: cancel.isPending,
    retryRun: (runId: string) => retry.mutate({ runId, llm: selection }),
    isRetrying: retry.isPending,
  };
}
