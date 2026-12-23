import { describe, expect, it } from 'vitest';
import { agentConversation, execution, message, run } from '@/shared/test/fixtures';
import { buildChatItems, findActiveRun } from './build-chat-items';

describe('buildChatItems', () => {
  it('hides tool messages and attaches executions to tool calls', () => {
    const items = buildChatItems(agentConversation());
    expect(items.map((item) => item.kind)).toEqual(['user', 'assistant', 'assistant']);
    const withTools = items[1];
    expect(withTools?.kind === 'assistant' && withTools.toolCalls[0]?.executions).toHaveLength(1);
  });

  it('orders retry attempts', () => {
    const detail = agentConversation();
    detail.executions = [
      execution({ id: 'e2', attempt: 2, retryOfId: 'e1' }),
      execution({ id: 'e1', attempt: 1, status: 'failed' }),
    ];
    const item = buildChatItems(detail)[1];
    const attempts = item?.kind === 'assistant' ? item.toolCalls[0]?.executions : [];
    expect(attempts?.map((entry) => entry.attempt)).toEqual([1, 2]);
  });

  it('places a notice right after the last message of a failed run', () => {
    const detail = agentConversation();
    detail.runs = [run({ status: 'failed', error: 'LLM offline' })];
    detail.messages.push(message({ id: 'm5', seq: 5, role: 'user', content: 'next', runId: 'r2' }));
    const kinds = buildChatItems(detail).map((item) => item.kind);
    expect(kinds).toEqual(['user', 'assistant', 'assistant', 'run-notice', 'user']);
  });

  it('skips empty completed assistant messages but keeps streaming ones', () => {
    const detail = agentConversation();
    detail.messages = [
      message({ id: 'a', seq: 1, content: '' }),
      message({ id: 'b', seq: 2, content: '', status: 'streaming' }),
    ];
    expect(buildChatItems(detail).map((item) => item.id)).toEqual(['b']);
  });
});

describe('findActiveRun', () => {
  it('returns a running or awaiting run', () => {
    const detail = agentConversation();
    detail.runs = [run(), run({ id: 'r2', status: 'awaiting_approval' })];
    expect(findActiveRun(detail)?.id).toBe('r2');
  });
});
