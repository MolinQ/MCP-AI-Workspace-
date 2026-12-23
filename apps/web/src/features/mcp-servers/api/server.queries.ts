import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { McpServerDto, ServerPayload, ToolPolicy } from '@mcp-ai/shared';
import { removeServer, upsertServer } from '@/shared/api/cache-updaters';
import { queryKeys } from '@/shared/api/query-keys';
import { serverService } from './server.service';

export function useServers() {
  return useQuery({
    queryKey: queryKeys.servers,
    queryFn: ({ signal }) => serverService.list(signal),
  });
}

function useServerAction(
  action: (id: string) => Promise<McpServerDto>,
  failureMessage: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (server) => {
      upsertServer(queryClient, server);
      void queryClient.invalidateQueries({ queryKey: queryKeys.servers });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tools });
      void queryClient.invalidateQueries({ queryKey: queryKeys.resources });
    },
    onError: (error) =>
      toast.error(failureMessage, { description: (error as Error).message }),
  });
}

export const useConnectServer = () =>
  useServerAction(serverService.connect, 'Could not connect the server');
export const useDisconnectServer = () =>
  useServerAction(serverService.disconnect, 'Could not disconnect the server');
export const useRefreshServer = () =>
  useServerAction(serverService.refresh, 'Could not refresh the server');

export function useSaveServer(serverId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ServerPayload) =>
      serverId
        ? serverService.update(serverId, payload)
        : serverService.create(payload),
    onSuccess: (server) => {
      upsertServer(queryClient, server);
      void queryClient.invalidateQueries({ queryKey: queryKeys.servers });
      toast.success(serverId ? 'Server updated' : 'Server added', {
        description: `Connecting to ${server.name}…`,
      });
    },
  });
}

export function useDeleteServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (server: McpServerDto) => serverService.remove(server.id),
    onSuccess: (_, server) => {
      removeServer(queryClient, server.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.tools });
      void queryClient.invalidateQueries({ queryKey: queryKeys.resources });
      toast.success(`${server.name} removed`);
    },
    onError: (error) =>
      toast.error('Could not remove the server', {
        description: (error as Error).message,
      }),
  });
}

export function useSetServerPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { serverId: string; policy: ToolPolicy }) =>
      serverService.setPolicy(variables.serverId, variables.policy),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.tools }),
    onError: (error) =>
      toast.error('Could not update permissions', {
        description: (error as Error).message,
      }),
  });
}
