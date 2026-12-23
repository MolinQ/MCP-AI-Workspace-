import { RunService } from './run.service.js';

type Deps = ConstructorParameters<typeof RunService>[0];

const now = new Date();
const run = {
  id: 'r1',
  conversationId: 'c1',
  userId: 'u1',
  status: 'running',
  model: 'model',
  error: null,
  startedAt: now,
  finishedAt: null,
};
const message = {
  id: 'm1',
  seq: 1,
  conversationId: 'c1',
  runId: null,
  role: 'user',
  content: 'Hello',
  toolCalls: [],
  toolCallId: null,
  status: 'complete',
  createdAt: now,
};

function createService(execute: (context: { signal: AbortSignal }) => Promise<void>) {
  const logger = { error: vi.fn() };
  const service = new RunService({
    runner: { execute },
    llm: { resolve: () => ({ model: 'model' }) },
    conversations: {
      findOwned: vi.fn().mockResolvedValue({}),
      touch: vi.fn().mockResolvedValue(undefined),
    },
    messages: {
      countUserMessages: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue(message),
      update: vi.fn().mockResolvedValue(message),
    },
    runs: {
      findActiveByConversation: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(run),
    },
    events: { publish: vi.fn() },
    logger,
  } as unknown as Deps);
  return { service, logger };
}

describe('RunService', () => {
  it('waits for an aborted run to finish before the conversation is removed', async () => {
    let settled = false;
    const { service } = createService(
      ({ signal }) =>
        new Promise((resolve) => {
          signal.addEventListener('abort', () =>
            setTimeout(() => {
              settled = true;
              resolve();
            }, 20),
          );
        }),
    );
    await service.sendMessage('u1', 'c1', 'Hello');
    await service.cancelConversationRuns('c1');
    expect(settled).toBe(true);
  });

  it('logs a crashed run instead of leaving the rejection unhandled', async () => {
    const { service, logger } = createService(() => Promise.reject(new Error('gone')));
    await service.sendMessage('u1', 'c1', 'Hello');
    await vi.waitFor(() => expect(logger.error).toHaveBeenCalledTimes(1));
  });
});
