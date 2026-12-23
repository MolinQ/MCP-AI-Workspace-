import { z } from 'zod';

export const llmProviderIdSchema = z.enum(['local', 'cloud']);

export const llmSelectionSchema = z.object({
  provider: llmProviderIdSchema,
  model: z.string().trim().min(1).max(200),
});

export const llmModelSchema = z.object({
  id: z.string(),
  installed: z.boolean().nullable(),
});

export const llmProviderSchema = z.object({
  id: llmProviderIdSchema,
  name: z.string(),
  baseUrl: z.string(),
  configured: z.boolean(),
  apiKeyVariable: z.string().nullable(),
  available: z.boolean(),
  error: z.string().nullable(),
  defaultModel: z.string(),
  models: z.array(llmModelSchema),
});

export type LlmProviderId = z.infer<typeof llmProviderIdSchema>;
export type LlmSelection = z.infer<typeof llmSelectionSchema>;
export type LlmModelDto = z.infer<typeof llmModelSchema>;
export type LlmProviderDto = z.infer<typeof llmProviderSchema>;
