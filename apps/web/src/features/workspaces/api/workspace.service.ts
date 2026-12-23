import type { WorkspaceDto, WorkspaceInput, WorkspaceUpdate } from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const workspaceService = {
  list(signal?: AbortSignal) {
    return httpClient.get<WorkspaceDto[]>('/workspaces', { signal });
  },
  create(input: WorkspaceInput) {
    return httpClient.post<WorkspaceDto>('/workspaces', { body: input });
  },
  update(id: string, input: WorkspaceUpdate) {
    return httpClient.patch<WorkspaceDto>(`/workspaces/${id}`, { body: input });
  },
  remove(id: string) {
    return httpClient.delete<void>(`/workspaces/${id}`);
  },
};
