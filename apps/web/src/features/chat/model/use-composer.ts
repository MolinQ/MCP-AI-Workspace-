import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { useDraftStore } from './draft.store';

const MAX_LENGTH = 20_000;

export function useComposer(
  conversationId: string,
  send: (content: string) => Promise<unknown>,
  canSend: boolean,
) {
  const draft = useDraftStore((state) => state.drafts[conversationId] ?? '');
  const setDraft = useDraftStore((state) => state.setDraft);
  const clearDraft = useDraftStore((state) => state.clearDraft);
  const [isSending, setIsSending] = useState(false);

  const setText = useCallback(
    (text: string) => setDraft(conversationId, text.slice(0, MAX_LENGTH)),
    [conversationId, setDraft],
  );

  const submit = useCallback(async () => {
    const content = draft.trim();
    if (!content || isSending || !canSend) return;
    setIsSending(true);
    clearDraft(conversationId);
    try {
      await send(content);
    } catch (error) {
      setDraft(conversationId, content);
      toast.error('Message was not sent', { description: (error as Error).message });
    } finally {
      setIsSending(false);
    }
  }, [canSend, clearDraft, conversationId, draft, isSending, send, setDraft]);

  return { text: draft, setText, submit, isSending, maxLength: MAX_LENGTH };
}
