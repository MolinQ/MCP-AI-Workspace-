import type { Env } from '../../config/env.js';
import type { LlmProviderConfig } from './llm-registry.js';

const LOCAL_API_KEY = 'local';
const LOCAL_TEMPERATURE = 0.2;

export function createLlmProviderConfigs(
  env: Env,
): [LlmProviderConfig, ...LlmProviderConfig[]] {
  return [
    {
      id: 'local',
      name: 'Local model',
      baseUrl: env.LOCAL_LLM_BASE_URL,
      apiKey: LOCAL_API_KEY,
      apiKeyVariable: null,
      models: [env.LOCAL_LLM_MODEL],
      discoverModels: true,
      temperature: LOCAL_TEMPERATURE,
    },
    {
      id: 'cloud',
      name: env.CLOUD_LLM_NAME,
      baseUrl: env.CLOUD_LLM_BASE_URL,
      apiKey: env.CLOUD_LLM_API_KEY,
      apiKeyVariable: 'CLOUD_LLM_API_KEY',
      models: env.CLOUD_LLM_MODELS,
      discoverModels: false,
    },
  ];
}
