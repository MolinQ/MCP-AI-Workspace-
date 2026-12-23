import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { env } from '@/shared/config/env';
import { EventStreamClient } from '@/shared/api/event-stream';
import { httpClient } from '@/shared/api/http-client';
import { applyEvent } from './apply-event';
import { useRealtimeStore } from '@/shared/model/realtime.store';

export function useRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const client = new EventStreamClient({
      url: `${env.apiBaseUrl}/events`,
      refreshSession: () => httpClient.refreshSession(),
      onEvent: (event) => applyEvent(queryClient, event),
      onStatus: (status) => useRealtimeStore.getState().setStatus(status),
      onReconnect: () => void queryClient.invalidateQueries(),
    });
    client.start();
    return () => client.stop();
  }, [queryClient]);
}
