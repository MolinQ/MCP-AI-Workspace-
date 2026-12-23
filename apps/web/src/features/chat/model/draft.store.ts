import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSafeStorage } from '@/shared/lib/safe-storage';

interface DraftState {
  drafts: Record<string, string>;
  setDraft: (conversationId: string, text: string) => void;
  clearDraft: (conversationId: string) => void;
}

export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      setDraft: (conversationId, text) =>
        set((state) => ({ drafts: { ...state.drafts, [conversationId]: text } })),
      clearDraft: (conversationId) =>
        set((state) => {
          const drafts = { ...state.drafts };
          delete drafts[conversationId];
          return { drafts };
        }),
    }),
    {
      name: 'mcp-workspace-drafts',
      storage: createSafeStorage<Pick<DraftState, 'drafts'>>(),
      partialize: (state) => ({ drafts: state.drafts }),
    },
  ),
);
