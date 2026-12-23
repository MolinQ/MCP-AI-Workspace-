import type {
  LlmProviderDto,
  LlmProviderId,
  LlmSelection,
} from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import { LlmClient } from './llm.client.js';

export interface LlmProviderConfig {
  id: LlmProviderId;
  name: string;
  baseUrl: string;
  apiKey: string | undefined;
  apiKeyVariable: string | null;
  models: [string, ...string[]];
  discoverModels: boolean;
  temperature?: number;
}

export interface ResolvedLlm {
  client: LlmClient;
  model: string;
}

interface LlmProvider {
  config: LlmProviderConfig;
  client: LlmClient | null;
}

export class LlmRegistry {
  private readonly providers: Map<LlmProviderId, LlmProvider>;
  private readonly defaultSelection: LlmSelection;

  constructor(configs: [LlmProviderConfig, ...LlmProviderConfig[]]) {
    const [first] = configs;
    this.defaultSelection = { provider: first.id, model: first.models[0] };
    this.providers = new Map(
      configs.map((config) => [
        config.id,
        { config, client: this.createClient(config) },
      ]),
    );
  }

  resolve(selection: LlmSelection = this.defaultSelection): ResolvedLlm {
    const provider = this.providers.get(selection.provider);
    if (!provider) {
      throw AppError.badRequest(
        `Unknown model provider "${selection.provider}"`,
      );
    }
    const { config, client } = provider;
    if (!client) {
      throw AppError.badRequest(
        `${config.name} is not configured. Set ${config.apiKeyVariable} in the API environment and restart the API.`,
      );
    }
    if (!config.discoverModels && !config.models.includes(selection.model)) {
      throw AppError.badRequest(
        `Model "${selection.model}" is not enabled for ${config.name}`,
      );
    }
    return { client, model: selection.model };
  }

  list(): Promise<LlmProviderDto[]> {
    return Promise.all(
      [...this.providers.values()].map((provider) => this.describe(provider)),
    );
  }

  private async describe({
    config,
    client,
  }: LlmProvider): Promise<LlmProviderDto> {
    const base = {
      id: config.id,
      name: config.name,
      baseUrl: config.baseUrl,
      configured: client !== null,
      apiKeyVariable: config.apiKeyVariable,
      defaultModel: config.models[0],
    };
    const unverified = config.models.map((id) => ({ id, installed: null }));

    if (!client) {
      return { ...base, available: false, error: null, models: unverified };
    }
    try {
      const installed = await client.listModels();
      return {
        ...base,
        available: true,
        error: null,
        models: config.discoverModels
          ? this.mergeModels(config.models, installed)
          : unverified,
      };
    } catch (error) {
      return {
        ...base,
        available: false,
        error: error instanceof Error ? error.message : String(error),
        models: unverified,
      };
    }
  }

  private mergeModels(configured: string[], installed: string[]) {
    return [...new Set([...configured, ...installed])].map((id) => ({
      id,
      installed: installed.includes(id),
    }));
  }

  private createClient(config: LlmProviderConfig) {
    if (!config.apiKey) return null;
    return new LlmClient({
      provider: config.id,
      name: config.name,
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      apiKeyVariable: config.apiKeyVariable,
      temperature: config.temperature,
    });
  }
}
