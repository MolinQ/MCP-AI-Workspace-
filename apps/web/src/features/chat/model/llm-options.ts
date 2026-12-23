import {
  llmProviderIdSchema,
  type LlmModelDto,
  type LlmProviderDto,
  type LlmSelection,
} from '@mcp-ai/shared';

export type LlmState = 'ready' | 'missing-key' | 'offline' | 'not-installed';

const SEPARATOR = ':';

export function toOptionValue({ provider, model }: LlmSelection) {
  return `${provider}${SEPARATOR}${model}`;
}

export function fromOptionValue(value: string): LlmSelection | null {
  const index = value.indexOf(SEPARATOR);
  const provider = llmProviderIdSchema.safeParse(value.slice(0, index));
  const model = value.slice(index + 1);
  return provider.success && model ? { provider: provider.data, model } : null;
}

function findProvider(providers: LlmProviderDto[], selection: LlmSelection) {
  return providers.find((provider) => provider.id === selection.provider);
}

function findModel(
  provider: LlmProviderDto,
  selection: LlmSelection,
): LlmModelDto | undefined {
  return provider.models.find((model) => model.id === selection.model);
}

function isLocalOffline(provider: LlmProviderDto) {
  return provider.id === 'local' && !provider.available;
}

export function resolveSelection(
  providers: LlmProviderDto[] | undefined,
  stored: LlmSelection | null,
): LlmSelection | null {
  if (!providers) return stored;
  if (stored) {
    const provider = findProvider(providers, stored);
    if (provider && (findModel(provider, stored) || isLocalOffline(provider))) {
      return stored;
    }
  }
  const [fallback] = providers;
  return fallback ? { provider: fallback.id, model: fallback.defaultModel } : null;
}

export function withSelectedModel(
  provider: LlmProviderDto,
  selection: LlmSelection | null,
): LlmModelDto[] {
  if (selection?.provider !== provider.id || findModel(provider, selection)) {
    return provider.models;
  }
  return [...provider.models, { id: selection.model, installed: null }];
}

export function describeLlmState(
  provider: LlmProviderDto,
  selection: LlmSelection,
): LlmState {
  if (!provider.configured) return 'missing-key';
  if (!provider.available) return 'offline';
  if (findModel(provider, selection)?.installed === false) return 'not-installed';
  return 'ready';
}
