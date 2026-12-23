import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { User } from '@mcp-ai/shared';
import { isApiError } from '@/shared/api/api-error';
import { authService } from './auth.service';

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
};

export function useSession() {
  return useQuery<User | null>({
    queryKey: authKeys.session(),
    queryFn: async ({ signal }) => {
      try {
        return await authService.getCurrentUser(signal);
      } catch (error) {
        if (isApiError(error) && error.isUnauthorized) {
          return null;
        }
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.login,
    onSuccess: (user) => queryClient.setQueryData(authKeys.session(), user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.register,
    onSuccess: (user) => queryClient.setQueryData(authKeys.session(), user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== authKeys.all[0],
      });
      queryClient.setQueryData(authKeys.session(), null);
    },
  });
}
