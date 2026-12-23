import { create } from 'zustand';
import type { StreamStatus } from '@/shared/api/event-stream';

interface StreamingBuffer {
  text: string;
  fromStart: boolean;
}

interface RealtimeState {
  status: StreamStatus;
  streaming: Record<string, StreamingBuffer>;
  setStatus: (status: StreamStatus) => void;
  startMessage: (messageId: string) => void;
  appendDelta: (messageId: string, delta: string) => void;
  finishMessage: (messageId: string) => void;
}

export const useRealtimeStore = create<RealtimeState>()((set) => ({
  status: 'connecting',
  streaming: {},
  setStatus: (status) => set({ status }),
  startMessage: (messageId) =>
    set((state) => ({
      streaming: { ...state.streaming, [messageId]: { text: '', fromStart: true } },
    })),
  appendDelta: (messageId, delta) =>
    set((state) => {
      const current = state.streaming[messageId] ?? { text: '', fromStart: false };
      return {
        streaming: {
          ...state.streaming,
          [messageId]: { ...current, text: current.text + delta },
        },
      };
    }),
  finishMessage: (messageId) =>
    set((state) => {
      if (!state.streaming[messageId]) return state;
      const next = { ...state.streaming };
      delete next[messageId];
      return { streaming: next };
    }),
}));

export function useStreamingText(messageId: string) {
  return useRealtimeStore((state) => {
    const buffer = state.streaming[messageId];
    return buffer?.fromStart ? buffer.text : null;
  });
}
