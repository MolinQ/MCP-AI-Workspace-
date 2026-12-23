import { QueryClient } from '@tanstack/react-query';
import type { ConversationDetailDto, ToolExecutionDto } from '@mcp-ai/shared';
import { agentConversation, execution, run } from '@/shared/test/fixtures';
import { upsertExecution, upsertRun } from './cache-updaters';
import { queryKeys } from './query-keys';

describe('cache updaters', () => {
  it('ignores a late "running" response for a finished manual execution', () => {
    const client = new QueryClient();
    const manual = { source: 'manual' as const, conversationId: null };
    const read = () =>
      client.getQueryData<ToolExecutionDto[]>(queryKeys.manualExecutions)?.map((item) => item.status);

    upsertExecution(client, execution({ ...manual, status: 'running' }));
    expect(read()).toEqual(['running']);
    upsertExecution(client, execution({ ...manual, status: 'succeeded' }));
    upsertExecution(client, execution({ ...manual, status: 'running' }));
    expect(read()).toEqual(['succeeded']);
  });

  it('ignores a late "running" response for a failed run', () => {
    const client = new QueryClient();
    const key = queryKeys.conversation('c1');
    client.setQueryData(key, { ...agentConversation(), runs: [run({ status: 'failed' })] });
    upsertRun(client, run({ status: 'running' }));
    upsertRun(client, run({ id: 'r2', status: 'running' }));
    expect(
      client.getQueryData<ConversationDetailDto>(key)?.runs.map((item) => item.status),
    ).toEqual(['failed', 'running']);
  });
});
