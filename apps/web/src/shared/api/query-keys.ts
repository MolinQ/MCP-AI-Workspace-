export const queryKeys = {
  workspaces: ['workspaces'] as const,
  conversationsRoot: (workspaceId: string) =>
    ['conversations', workspaceId] as const,
  conversations: (workspaceId: string, search: string) =>
    ['conversations', workspaceId, search] as const,
  conversation: (conversationId: string) =>
    ['conversation', conversationId] as const,
  servers: ['servers'] as const,
  tools: ['tools'] as const,
  resources: ['resources'] as const,
  resource: (serverId: string, uri: string) =>
    ['resource', serverId, uri] as const,
  manualExecutions: ['executions', 'manual'] as const,
  llmProviders: ['llm', 'providers'] as const,
};
