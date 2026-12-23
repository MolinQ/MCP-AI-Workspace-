import { useMemo } from 'react';
import { useLlmProviders } from '../api/chat.queries';
import { describeLlmState, resolveSelection } from './llm-options';
import { useLlmSelectionStore } from './llm-selection.store';

export function useLlmSelection() {
  const providers = useLlmProviders();
  const stored = useLlmSelectionStore((state) => state.selection);
  const select = useLlmSelectionStore((state) => state.select);

  const selection = useMemo(
    () => resolveSelection(providers.data, stored),
    [providers.data, stored],
  );
  const provider = providers.data?.find((item) => item.id === selection?.provider);
  const state = provider && selection ? describeLlmState(provider, selection) : null;

  return {
    providers: providers.data ?? [],
    error: providers.error,
    selection,
    provider,
    state,
    canSend: state !== 'missing-key',
    select,
  };
}

export type LlmSelectionModel = ReturnType<typeof useLlmSelection>;
