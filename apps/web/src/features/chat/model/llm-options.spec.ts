import type { LlmProviderDto } from '@mcp-ai/shared';
import {
  describeLlmState,
  fromOptionValue,
  resolveSelection,
  toOptionValue,
  withSelectedModel,
} from './llm-options';

const local: LlmProviderDto = {
  id: 'local',
  name: 'Local model',
  baseUrl: 'http://localhost:11434/v1',
  configured: true,
  apiKeyVariable: null,
  available: true,
  error: null,
  defaultModel: 'qwen2.5:7b',
  models: [{ id: 'qwen2.5:7b', installed: true }],
};
const cloud: LlmProviderDto = {
  ...local,
  id: 'cloud',
  name: 'Cloud',
  configured: false,
  apiKeyVariable: 'CLOUD_LLM_API_KEY',
  available: false,
  defaultModel: 'vendor/a',
  models: [
    { id: 'vendor/a', installed: null },
    { id: 'vendor/b:free', installed: null },
  ],
};
const cloudModel = { provider: 'cloud' as const, model: 'vendor/b:free' };

describe('llm options', () => {
  it('round-trips model ids that contain colons', () => {
    expect(fromOptionValue(toOptionValue(cloudModel))).toEqual(cloudModel);
  });

  it.each(['', 'local:', 'unknown:model', 'local'])('rejects option value "%s"', (value) => {
    expect(fromOptionValue(value)).toBeNull();
  });

  it('defaults to the first provider', () => {
    expect(resolveSelection([local, cloud], null)).toEqual({
      provider: 'local',
      model: 'qwen2.5:7b',
    });
  });

  it('keeps a cloud model selected even without an API key', () => {
    expect(resolveSelection([local, cloud], cloudModel)).toEqual(cloudModel);
  });

  it('falls back when the stored model is no longer offered', () => {
    const stored = { provider: 'cloud' as const, model: 'vendor/removed' };
    expect(resolveSelection([local, cloud], stored)?.provider).toBe('local');
  });

  it('keeps a discovered local model while the local provider is offline', () => {
    const stored = { provider: 'local' as const, model: 'llama3.1:8b' };
    const offline = { ...local, available: false };
    expect(resolveSelection([offline, cloud], stored)).toEqual(stored);
    expect(withSelectedModel(offline, stored).map((model) => model.id)).toContain('llama3.1:8b');
  });

  it('describes the state of the selected model', () => {
    const selection = { provider: 'local' as const, model: 'qwen2.5:7b' };
    const missing = { ...local, models: [{ id: 'qwen2.5:7b', installed: false }] };
    expect(describeLlmState(local, selection)).toBe('ready');
    expect(describeLlmState(missing, selection)).toBe('not-installed');
    expect(describeLlmState({ ...local, available: false }, selection)).toBe('offline');
    expect(describeLlmState(cloud, cloudModel)).toBe('missing-key');
  });
});
