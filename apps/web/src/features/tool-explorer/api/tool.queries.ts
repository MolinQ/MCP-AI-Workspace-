import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ToolDto, ToolPolicy } from '@mcp-ai/shared';
import { queryKeys } from '@/shared/api/query-keys';
import { toolService } from './tool.service';

export function useTools() {
  return useQuery({
    queryKey: queryKeys.tools,
    queryFn: ({ signal }) => toolService.listTools(signal),
  });
}

export function useResources() {
  return useQuery({
    queryKey: queryKeys.resources,
    queryFn: ({ signal }) => toolService.listResources(signal),
  });
}

export function useResourceContent(serverId: string, uri: string) {
  return useQuery({
    queryKey: queryKeys.resource(serverId, uri),
    queryFn: ({ signal }) => toolService.readResource(serverId, uri, signal),
  });
}

export function useSetToolPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { serverId: string; toolName: string; policy: ToolPolicy }) =>
      toolService.setPolicy(variables.serverId, variables.toolName, variables.policy),
    onSuccess: (tool) =>
      queryClient.setQueryData<ToolDto[]>(queryKeys.tools, (tools) =>
        tools?.map((candidate) =>
          candidate.serverId === tool.serverId && candidate.name === tool.name
            ? tool
            : candidate,
        ),
      ),
    onError: (error) =>
      toast.error('Could not update the permission', {
        description: (error as Error).message,
      }),
  });
}
