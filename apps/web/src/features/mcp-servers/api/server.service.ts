import type {
  McpServerDto,
  ServerPayload,
  ToolDto,
  ToolPolicy,
} from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const serverService = {
  list(signal?: AbortSignal) {
    return httpClient.get<McpServerDto[]>('/servers', { signal });
  },
  create(payload: ServerPayload) {
    return httpClient.post<McpServerDto>('/servers', { body: payload });
  },
  update(id: string, payload: ServerPayload) {
    return httpClient.put<McpServerDto>(`/servers/${id}`, { body: payload });
  },
  remove(id: string) {
    return httpClient.delete<void>(`/servers/${id}`);
  },
  connect(id: string) {
    return httpClient.post<McpServerDto>(`/servers/${id}/connect`);
  },
  disconnect(id: string) {
    return httpClient.post<McpServerDto>(`/servers/${id}/disconnect`);
  },
  refresh(id: string) {
    return httpClient.post<McpServerDto>(`/servers/${id}/refresh`);
  },
  setPolicy(id: string, policy: ToolPolicy) {
    return httpClient.put<ToolDto[]>(`/servers/${id}/policy`, { body: { policy } });
  },
};
