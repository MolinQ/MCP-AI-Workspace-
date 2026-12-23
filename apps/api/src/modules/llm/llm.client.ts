import OpenAI, {
  APIConnectionError,
  APIError,
  APIUserAbortError,
} from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';
import type { LlmProviderId } from '@mcp-ai/shared';

const MODELS_TIMEOUT_MS = 4_000;

export interface LlmConfig {
  provider: LlmProviderId;
  name: string;
  baseUrl: string;
  apiKey: string;
  apiKeyVariable: string | null;
  temperature?: number;
}

export interface LlmToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LlmToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface LlmCompletion {
  content: string;
  toolCalls: LlmToolCall[];
}

export interface StreamChatParams {
  model: string;
  messages: ChatCompletionMessageParam[];
  tools: LlmToolDefinition[];
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmError';
  }
}

export function isAbortError(error: unknown) {
  return (
    error instanceof APIUserAbortError ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export class LlmClient {
  private readonly client: OpenAI;
  private readonly config: LlmConfig;

  constructor(config: LlmConfig) {
    this.config = config;
    this.client = new OpenAI({
      baseURL: config.baseUrl,
      apiKey: config.apiKey,
      maxRetries: 1,
      timeout: 5 * 60_000,
    });
  }

  async streamChat({
    model,
    messages,
    tools,
    signal,
    onDelta,
  }: StreamChatParams): Promise<LlmCompletion> {
    const toolDefinitions: ChatCompletionTool[] = tools.map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));

    try {
      const stream = await this.client.chat.completions.create(
        {
          model,
          messages,
          stream: true,
          ...(this.config.temperature === undefined
            ? {}
            : { temperature: this.config.temperature }),
          ...(toolDefinitions.length > 0 ? { tools: toolDefinitions } : {}),
        },
        { signal },
      );

      let content = '';
      const calls = new Map<number, LlmToolCall>();

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        if (!delta) continue;
        if (delta.content) {
          content += delta.content;
          onDelta(delta.content);
        }
        delta.tool_calls?.forEach((call, position) => {
          const index = call.index ?? position;
          const existing = calls.get(index) ?? {
            id: call.id ?? `call_${index}_${Date.now()}`,
            name: '',
            arguments: '',
          };
          if (call.id) existing.id = call.id;
          if (call.function?.name) existing.name += call.function.name;
          if (call.function?.arguments)
            existing.arguments += call.function.arguments;
          calls.set(index, existing);
        });
      }

      return {
        content,
        toolCalls: [...calls.values()].filter((call) => call.name),
      };
    } catch (error) {
      throw this.normalizeError(error, model);
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const models = await this.client.models.list({
        timeout: MODELS_TIMEOUT_MS,
        maxRetries: 0,
      });
      return models.data.map((model) => model.id);
    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  private normalizeError(error: unknown, model?: string): Error {
    if (isAbortError(error)) return error as Error;
    if (error instanceof APIConnectionError) {
      return new LlmError(this.connectionMessage());
    }
    if (error instanceof APIError) {
      return new LlmError(this.apiMessage(error, model));
    }
    return error instanceof Error ? error : new LlmError(String(error));
  }

  private connectionMessage() {
    const { name, baseUrl, provider } = this.config;
    const hint =
      provider === 'local'
        ? 'Make sure Ollama is running.'
        : 'Check the internet connection and the base URL.';
    return `Cannot reach ${name} at ${baseUrl}. ${hint}`;
  }

  private apiMessage(error: APIError, model: string | undefined) {
    const { name, apiKeyVariable, provider } = this.config;
    if (error.status === 404 && model) {
      const hint = provider === 'local' ? ` Run: ollama pull ${model}` : '';
      return `Model "${model}" was not found in ${name}.${hint}`;
    }
    if (error.status === 401 && apiKeyVariable) {
      return `${name} rejected the API key. Check ${apiKeyVariable}.`;
    }
    if (error.status === 402) {
      return `${name} has no credits left for this model.`;
    }
    if (error.status === 429) {
      return `${name} rate limit reached. Wait a little or choose another model.`;
    }
    return `${name} error ${error.status ?? ''}: ${error.message}`;
  }
}
