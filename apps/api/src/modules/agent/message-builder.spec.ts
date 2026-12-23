import { describe, expect, it } from 'vitest';
import type { MessageDto } from '@mcp-ai/shared';
import { INTERRUPTED_TOOL_RESULT, buildChatMessages } from './message-builder.js';

function message(overrides: Partial<MessageDto> & Pick<MessageDto, 'id' | 'seq' | 'role'>): MessageDto {
  return {
    conversationId: 'c1',
    runId: null,
    content: '',
    toolCalls: [],
    toolCallId: null,
    status: 'complete',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

const toolCall = {
  id: 'call-1',
  llmName: 'demo__calculate',
  serverId: 's1',
  serverName: 'Demo',
  toolName: 'calculate',
  arguments: '{"expression":"1+1"}',
};

describe('buildChatMessages', () => {
  it('starts with the system prompt and maps roles', () => {
    const result = buildChatMessages('system', [
      message({ id: '1', seq: 1, role: 'user', content: 'hi' }),
      message({ id: '2', seq: 2, role: 'assistant', content: 'hello' }),
    ]);
    expect(result).toEqual([
      { role: 'system', content: 'system' },
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
    ]);
  });

  it('places tool results right after the assistant tool call', () => {
    const result = buildChatMessages('s', [
      message({ id: '1', seq: 1, role: 'user', content: 'calc' }),
      message({ id: '2', seq: 2, role: 'assistant', toolCalls: [toolCall] }),
      message({ id: '3', seq: 3, role: 'tool', toolCallId: 'call-1', content: '2' }),
    ]);
    expect(result[2]).toMatchObject({
      role: 'assistant',
      tool_calls: [{ id: 'call-1', function: { name: 'demo__calculate' } }],
    });
    expect(result[3]).toEqual({ role: 'tool', tool_call_id: 'call-1', content: '2' });
  });

  it('fills missing tool results for interrupted calls', () => {
    const result = buildChatMessages('s', [
      message({ id: '1', seq: 1, role: 'user', content: 'calc' }),
      message({ id: '2', seq: 2, role: 'assistant', toolCalls: [toolCall], status: 'interrupted' }),
    ]);
    expect(result.at(-1)).toEqual({
      role: 'tool',
      tool_call_id: 'call-1',
      content: INTERRUPTED_TOOL_RESULT,
    });
  });

  it('drops empty assistant messages', () => {
    const result = buildChatMessages('s', [
      message({ id: '1', seq: 1, role: 'user', content: 'hi' }),
      message({ id: '2', seq: 2, role: 'assistant', content: '', status: 'error' }),
    ]);
    expect(result).toHaveLength(2);
  });

  it('trims long histories to start at a user message', () => {
    const history = Array.from({ length: 10 }, (_, index) =>
      message({
        id: String(index),
        seq: index,
        role: index % 2 === 0 ? 'user' : 'assistant',
        content: `m${index}`,
      }),
    );
    const result = buildChatMessages('s', history, 5);
    expect(result[1]).toEqual({ role: 'user', content: 'm6' });
  });
});
