import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { WorkspaceDto, WorkspaceInput, WorkspaceUpdate } from '@mcp-ai/shared';
import { queryKeys } from '@/shared/api/query-keys';
import { workspaceService } from './workspace.service';

function replaceWorkspace(workspaces: WorkspaceDto[] | undefined, workspace: WorkspaceDto) {
  if (!workspaces) return [workspace];
  const exists = workspaces.some((candidate) => candidate.id === workspace.id);
  return exists
    ? workspaces.map((candidate) => (candidate.id === workspace.id ? workspace : candidate))
    : [...workspaces, workspace];
}

export function useWorkspaces() {
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: ({ signal }) => workspaceService.list(signal),
    staleTime: 60_000,
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WorkspaceInput) => workspaceService.create(input),
    onSuccess: (workspace) =>
      queryClient.setQueryData<WorkspaceDto[]>(queryKeys.workspaces, (current) =>
        replaceWorkspace(current, workspace),
      ),
  });
}

export function useUpdateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { id: string; input: WorkspaceUpdate }) =>
      workspaceService.update(variables.id, variables.input),
    onSuccess: (workspace) =>
      queryClient.setQueryData<WorkspaceDto[]>(queryKeys.workspaces, (current) =>
        replaceWorkspace(current, workspace),
      ),
  });
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => workspaceService.remove(id),
    onSuccess: (_, id) =>
      queryClient.setQueryData<WorkspaceDto[]>(queryKeys.workspaces, (current) =>
        current?.filter((workspace) => workspace.id !== id),
      ),
    onError: (error) =>
      toast.error('Could not delete the workspace', { description: (error as Error).message }),
  });
}
