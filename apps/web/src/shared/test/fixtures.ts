import type {
  ConversationDetailDto,
  MessageDto,
  RunDto,
  ToolExecutionDto,
} from '@mcp-ai/shared';

export function message(overrides: Partial<MessageDto> & Pick<MessageDto, 'id' | 'seq'>): MessageDto {
  return {
    conversationId: 'c1',
    runId: 'r1',
    role: 'assistant',
    content: '',
    toolCalls: [],
    toolCallId: null,
    status: 'complete',
    createdAt: `2026-11-29T10:00:0${overrides.seq}.000Z`,
    ...overrides,
  };
}

export function run(overrides: Partial<RunDto> = {}): RunDto {
  return {
    id: 'r1',
    conversationId: 'c1',
    status: 'completed',
    model: 'qwen2.5:7b',
    error: null,
    startedAt: '2026-11-29T10:00:00.000Z',
    finishedAt: '2026-11-29T10:00:09.000Z',
    durationMs: 9000,
    ...overrides,
  };
}

export function execution(overrides: Partial<ToolExecutionDto> = {}): ToolExecutionDto {
  return {
    id: 'e1',
    serverId: 's1',
    serverName: 'Demo Tools',
    toolName: 'list_tasks',
    arguments: {},
    status: 'succeeded',
    source: 'agent',
    runId: 'r1',
    conversationId: 'c1',
    toolCallId: 'call-1',
    result: { content: [{ type: 'text', text: '[]' }] },
    error: null,
    attempt: 1,
    retryOfId: null,
    approval: 'approved',
    decidedAt: '2026-11-29T10:00:03.000Z',
    progress: null,
    createdAt: '2026-11-29T10:00:02.500Z',
    startedAt: '2026-11-29T10:00:03.000Z',
    finishedAt: '2026-11-29T10:00:03.200Z',
    durationMs: 200,
    ...overrides,
  };
}

export function agentConversation(): ConversationDetailDto {
  return {
    conversation: {
      id: 'c1',
      workspaceId: 'w1',
      title: 'Tasks',
      preview: null,
      createdAt: '2026-11-29T10:00:00.000Z',
      updatedAt: '2026-11-29T10:00:09.000Z',
    },
    messages: [
      message({ id: 'm1', seq: 1, role: 'user', content: 'List tasks' }),
      message({
        id: 'm2',
        seq: 2,
        toolCalls: [
          {
            id: 'call-1',
            llmName: 'demo_tools__list_tasks',
            serverId: 's1',
            serverName: 'Demo Tools',
            toolName: 'list_tasks',
            arguments: '{}',
          },
        ],
      }),
      message({ id: 'm3', seq: 3, role: 'tool', toolCallId: 'call-1', content: '[]' }),
      message({ id: 'm4', seq: 4, content: 'There are no tasks.' }),
    ],
    runs: [run()],
    executions: [execution()],
  };
}
