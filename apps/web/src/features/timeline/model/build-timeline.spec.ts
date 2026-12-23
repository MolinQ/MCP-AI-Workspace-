import { describe, expect, it } from 'vitest';
import { agentConversation, execution } from '@/shared/test/fixtures';
import { buildTimeline } from './build-timeline';

describe('buildTimeline', () => {
  it('produces the request → response → approval → tool → response → end flow', () => {
    const [group] = buildTimeline(agentConversation());
    expect(group?.number).toBe(1);
    expect(group?.steps.map((step) => step.kind)).toEqual([
      'user',
      'assistant',
      'approval',
      'tool',
      'assistant',
      'run-end',
    ]);
  });

  it('shows rejected calls as an approval step without a tool step', () => {
    const detail = agentConversation();
    detail.executions = [execution({ status: 'rejected', approval: 'rejected', startedAt: null })];
    const kinds = buildTimeline(detail)[0]?.steps.map((step) => step.kind);
    expect(kinds).toContain('approval');
    expect(kinds).not.toContain('tool');
  });

  it('skips approval steps for trusted tools', () => {
    const detail = agentConversation();
    detail.executions = [execution({ approval: 'trusted', decidedAt: null })];
    const kinds = buildTimeline(detail)[0]?.steps.map((step) => step.kind);
    expect(kinds).not.toContain('approval');
  });

  it('includes every retry attempt', () => {
    const detail = agentConversation();
    detail.executions = [
      execution({ status: 'failed', error: 'boom' }),
      execution({ id: 'e2', attempt: 2, approval: null, startedAt: '2026-11-29T10:00:05.000Z' }),
    ];
    const tools = buildTimeline(detail)[0]?.steps.filter((step) => step.kind === 'tool');
    expect(tools).toHaveLength(2);
  });
});
