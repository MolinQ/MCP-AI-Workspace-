import type {
  ResourceContentDto,
  ResourceDto,
  ToolDto,
  ToolPolicy,
} from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const toolService = {
  listTools(signal?: AbortSignal) {
    return httpClient.get<ToolDto[]>('/tools', { signal });
  },
  listResources(signal?: AbortSignal) {
    return httpClient.get<ResourceDto[]>('/resources', { signal });
  },
  readResource(serverId: string, uri: string, signal?: AbortSignal) {
    return httpClient.get<ResourceContentDto[]>(
      `/servers/${serverId}/resources/read?uri=${encodeURIComponent(uri)}`,
      { signal },
    );
  },
  setPolicy(serverId: string, toolName: string, policy: ToolPolicy) {
    return httpClient.put<ToolDto>(
      `/servers/${serverId}/tools/${encodeURIComponent(toolName)}/policy`,
      { body: { policy } },
    );
  },
};
