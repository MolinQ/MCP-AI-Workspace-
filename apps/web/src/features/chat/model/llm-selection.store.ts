import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LlmSelection } from '@mcp-ai/shared';
import { createSafeStorage } from '@/shared/lib/safe-storage';

interface LlmSelectionState {
  selection: LlmSelection | null;
  select: (selection: LlmSelection) => void;
}

export const useLlmSelectionStore = create<LlmSelectionState>()(
  persist(
    (set) => ({
      selection: null,
      select: (selection) => set({ selection }),
    }),
    {
      name: 'mcp-workspace-llm',
      storage: createSafeStorage<Pick<LlmSelectionState, 'selection'>>(),
      partialize: (state) => ({ selection: state.selection }),
    },
  ),
);
