import { loadEnv } from '../../config/env.js';
import { createLlmProviderConfigs } from './llm.config.js';
import { LlmRegistry } from './llm-registry.js';
import { LlmClient } from './llm.client.js';

const baseEnv = {
  DATABASE_URL: 'postgresql://test',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  CLOUD_LLM_NAME: 'Cloud',
  CLOUD_LLM_MODELS: 'vendor/a, vendor/b:free',
};

function createRegistry(env: Record<string, string> = {}) {
  return new LlmRegistry(
    createLlmProviderConfigs(loadEnv({ ...baseEnv, ...env })),
  );
}

describe('LlmRegistry', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses the local model by default', () => {
    expect(createRegistry().resolve().model).toBe('qwen2.5:7b');
  });

  it.each<[Record<string, string>]>([
    [{}],
    [{ CLOUD_LLM_API_KEY: '' }],
    [{ CLOUD_LLM_API_KEY: '  ' }],
  ])('rejects cloud models when the key is missing: %j', (env) => {
    expect(() =>
      createRegistry(env).resolve({ provider: 'cloud', model: 'vendor/a' }),
    ).toThrow(/CLOUD_LLM_API_KEY/);
  });

  it('resolves enabled cloud models and rejects others when the key is set', () => {
    const registry = createRegistry({ CLOUD_LLM_API_KEY: 'secret-key' });
    expect(
      registry.resolve({ provider: 'cloud', model: 'vendor/b:free' }).model,
    ).toBe('vendor/b:free');
    expect(() =>
      registry.resolve({ provider: 'cloud', model: 'vendor/expensive' }),
    ).toThrow(/not enabled/);
  });

  it('lists cloud models without a key and discovers local ones', async () => {
    const listModels = vi
      .spyOn(LlmClient.prototype, 'listModels')
      .mockResolvedValue(['llama3.1:8b']);
    const [local, cloud] = await createRegistry().list();
    expect(listModels).toHaveBeenCalledTimes(1);
    expect(local?.models).toEqual([
      { id: 'qwen2.5:7b', installed: false },
      { id: 'llama3.1:8b', installed: true },
    ]);
    expect(cloud).toMatchObject({ configured: false, available: false });
    expect(cloud?.models.map((model) => model.id)).toEqual([
      'vendor/a',
      'vendor/b:free',
    ]);
  });

  it('never exposes the API key and reports connection errors', async () => {
    vi.spyOn(LlmClient.prototype, 'listModels').mockRejectedValue(
      new Error('offline'),
    );
    const providers = await createRegistry({
      CLOUD_LLM_API_KEY: 'secret-key',
    }).list();
    expect(JSON.stringify(providers)).not.toContain('secret-key');
    expect(providers[1]).toMatchObject({
      configured: true,
      available: false,
      error: 'offline',
    });
  });
});
