import type {
  ConversationDetailDto,
  ConversationDto,
  LlmProviderDto,
  LlmSelection,
  RunDto,
  SendMessageResponse,
} from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const chatService = {
  listConversations(workspaceId: string, search: string, signal?: AbortSignal) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return httpClient.get<ConversationDto[]>(
      `/workspaces/${workspaceId}/conversations${query}`,
      { signal },
    );
  },
  createConversation(workspaceId: string) {
    return httpClient.post<ConversationDto>(`/workspaces/${workspaceId}/conversations`, {
      body: {},
    });
  },
  getConversation(id: string, signal?: AbortSignal) {
    return httpClient.get<ConversationDetailDto>(`/conversations/${id}`, { signal });
  },
  renameConversation(id: string, title: string) {
    return httpClient.patch<ConversationDto>(`/conversations/${id}`, { body: { title } });
  },
  deleteConversation(id: string) {
    return httpClient.delete<void>(`/conversations/${id}`);
  },
  sendMessage(id: string, content: string, llm: LlmSelection | null) {
    return httpClient.post<SendMessageResponse>(`/conversations/${id}/messages`, {
      body: { content, llm: llm ?? undefined },
    });
  },
  cancelRun(id: string) {
    return httpClient.post<RunDto>(`/runs/${id}/cancel`);
  },
  retryRun(id: string, llm: LlmSelection | null) {
    return httpClient.post<RunDto>(`/runs/${id}/retry`, {
      body: { llm: llm ?? undefined },
    });
  },
  llmProviders(signal?: AbortSignal) {
    return httpClient.get<LlmProviderDto[]>('/llm/providers', { signal });
  },
};
