import { create } from 'zustand';
import type { InspectorTab, SidebarTab } from '@mcp-ai/shared';

export type InspectorSelection =
  | { type: 'tool'; serverId: string; toolName: string }
  | { type: 'execution'; executionId: string; conversationId: string | null }
  | { type: 'resource'; serverId: string; uri: string };

interface WorkspaceUiState {
  sidebarTab: SidebarTab;
  rightTab: InspectorTab;
  selection: InspectorSelection | null;
  setSidebarTab: (tab: SidebarTab) => void;
  setRightTab: (tab: InspectorTab) => void;
  inspect: (selection: InspectorSelection) => void;
  clearSelection: () => void;
  hydrate: (state: { sidebarTab?: SidebarTab; rightTab?: InspectorTab }) => void;
}

export const useWorkspaceUi = create<WorkspaceUiState>()((set) => ({
  sidebarTab: 'chats',
  rightTab: 'timeline',
  selection: null,
  setSidebarTab: (sidebarTab) => set({ sidebarTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  inspect: (selection) => set({ selection, rightTab: 'inspector' }),
  clearSelection: () => set({ selection: null }),
  hydrate: (state) =>
    set({
      sidebarTab: state.sidebarTab ?? 'chats',
      rightTab: state.rightTab ?? 'timeline',
      selection: null,
    }),
}));
