import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { httpClient } from '@/shared/api/http-client';
import { authKeys } from '../api/auth.queries';

export function useSessionExpiry() {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      httpClient.onUnauthorized(() => {
        queryClient.setQueryData(authKeys.session(), null);
      }),
    [queryClient],
  );
}
