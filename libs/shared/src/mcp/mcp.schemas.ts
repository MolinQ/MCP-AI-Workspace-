import { z } from 'zod';

export const transportTypeSchema = z.enum(['stdio', 'http']);
export const serverStatusSchema = z.enum([
  'disconnected',
  'connecting',
  'connected',
  'error',
]);
export const toolPolicySchema = z.enum(['ask', 'trusted', 'blocked']);

export type TransportType = z.infer<typeof transportTypeSchema>;
export type ServerStatus = z.infer<typeof serverStatusSchema>;
export type ToolPolicy = z.infer<typeof toolPolicySchema>;

const stringRecordSchema = z.record(z.string(), z.string());

export const serverInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(48, 'Name must be at most 48 characters'),
    transport: transportTypeSchema,
    command: z.string().trim().optional(),
    args: z.array(z.string()).default([]),
    env: stringRecordSchema.default({}),
    url: z.string().trim().optional(),
    headers: stringRecordSchema.default({}),
    enabled: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.transport === 'stdio' && !value.command) {
      ctx.addIssue({
        code: 'custom',
        path: ['command'],
        message: 'Command is required for stdio servers',
      });
    }
    if (value.transport === 'http') {
      const parsed = z.url({ protocol: /^https?$/ }).safeParse(value.url);
      if (!parsed.success) {
        ctx.addIssue({
          code: 'custom',
          path: ['url'],
          message: 'Enter a valid http(s) URL',
        });
      }
    }
  });

export const serverCapabilitiesSchema = z.object({
  tools: z.boolean(),
  resources: z.boolean(),
  prompts: z.boolean(),
  logging: z.boolean(),
});

export const serverSchema = z.object({
  id: z.string(),
  name: z.string(),
  transport: transportTypeSchema,
  command: z.string().nullable(),
  args: z.array(z.string()),
  env: stringRecordSchema,
  url: z.string().nullable(),
  headers: stringRecordSchema,
  enabled: z.boolean(),
  status: serverStatusSchema,
  error: z.string().nullable(),
  capabilities: serverCapabilitiesSchema.nullable(),
  serverInfo: z
    .object({ name: z.string(), version: z.string() })
    .nullable(),
  instructions: z.string().nullable(),
  toolCount: z.number(),
  resourceCount: z.number(),
  connectedAt: z.string().nullable(),
  createdAt: z.string(),
});

export const toolSchema = z.object({
  serverId: z.string(),
  serverName: z.string(),
  name: z.string(),
  title: z.string().nullable(),
  description: z.string().nullable(),
  inputSchema: z.record(z.string(), z.unknown()),
  annotations: z
    .object({
      readOnlyHint: z.boolean().optional(),
      destructiveHint: z.boolean().optional(),
      idempotentHint: z.boolean().optional(),
      openWorldHint: z.boolean().optional(),
    })
    .nullable(),
  policy: toolPolicySchema,
});

export const resourceSchema = z.object({
  serverId: z.string(),
  serverName: z.string(),
  uri: z.string(),
  name: z.string(),
  title: z.string().nullable(),
  description: z.string().nullable(),
  mimeType: z.string().nullable(),
});

export const resourceContentSchema = z.object({
  uri: z.string(),
  mimeType: z.string().nullable(),
  text: z.string().nullable(),
  blob: z.string().nullable(),
});

export const toolPolicyInputSchema = z.object({ policy: toolPolicySchema });

export type ServerInput = z.input<typeof serverInputSchema>;
export type ServerPayload = z.output<typeof serverInputSchema>;
export type ServerCapabilities = z.infer<typeof serverCapabilitiesSchema>;
export type McpServerDto = z.infer<typeof serverSchema>;
export type ToolDto = z.infer<typeof toolSchema>;
export type ResourceDto = z.infer<typeof resourceSchema>;
export type ResourceContentDto = z.infer<typeof resourceContentSchema>;
