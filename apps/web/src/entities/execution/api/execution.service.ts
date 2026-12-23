import type { ToolExecutionDto } from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const executionService = {
  listManual(signal?: AbortSignal) {
    return httpClient.get<ToolExecutionDto[]>('/executions', { signal });
  },

  runTool(serverId: string, toolName: string, args: Record<string, unknown>) {
    return httpClient.post<ToolExecutionDto>(
      `/servers/${serverId}/tools/${encodeURIComponent(toolName)}/executions`,
      { body: { arguments: args } },
    );
  },

  approve(id: string, trust: boolean) {
    return httpClient.post<ToolExecutionDto>(`/executions/${id}/approve`, {
      body: { trust },
    });
  },

  reject(id: string) {
    return httpClient.post<ToolExecutionDto>(`/executions/${id}/reject`);
  },

  cancel(id: string) {
    return httpClient.post<ToolExecutionDto>(`/executions/${id}/cancel`);
  },

  retry(id: string) {
    return httpClient.post<ToolExecutionDto>(`/executions/${id}/retry`);
  },
};
