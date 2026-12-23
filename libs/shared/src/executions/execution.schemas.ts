import { z } from 'zod';

export const executionStatusSchema = z.enum([
  'pending_approval',
  'running',
  'succeeded',
  'failed',
  'rejected',
  'cancelled',
  'interrupted',
]);
export const executionSourceSchema = z.enum(['agent', 'manual']);
export const approvalStateSchema = z.enum(['pending', 'approved', 'rejected', 'trusted']);

export type ApprovalState = z.infer<typeof approvalStateSchema>;

export type ExecutionStatus = z.infer<typeof executionStatusSchema>;
export type ExecutionSource = z.infer<typeof executionSourceSchema>;

export const ACTIVE_EXECUTION_STATUSES: readonly ExecutionStatus[] = [
  'pending_approval',
  'running',
];

export const contentBlockSchema = z
  .object({
    type: z.string(),
    text: z.string().optional(),
    data: z.string().optional(),
    mimeType: z.string().optional(),
    uri: z.string().optional(),
    name: z.string().optional(),
    resource: z
      .object({
        uri: z.string(),
        mimeType: z.string().optional(),
        text: z.string().optional(),
        blob: z.string().optional(),
      })
      .optional(),
  })
  .loose();

export const toolResultSchema = z.object({
  content: z.array(contentBlockSchema),
  structuredContent: z.unknown().optional(),
  isError: z.boolean().optional(),
});

export const executionProgressSchema = z.object({
  progress: z.number(),
  total: z.number().nullable(),
  message: z.string().nullable(),
});

export const executionSchema = z.object({
  id: z.string(),
  serverId: z.string().nullable(),
  serverName: z.string(),
  toolName: z.string(),
  arguments: z.record(z.string(), z.unknown()),
  status: executionStatusSchema,
  source: executionSourceSchema,
  runId: z.string().nullable(),
  conversationId: z.string().nullable(),
  toolCallId: z.string().nullable(),
  result: toolResultSchema.nullable(),
  error: z.string().nullable(),
  attempt: z.number(),
  retryOfId: z.string().nullable(),
  approval: approvalStateSchema.nullable(),
  decidedAt: z.string().nullable(),
  progress: executionProgressSchema.nullable(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
});

export const manualExecutionInputSchema = z.object({
  arguments: z.record(z.string(), z.unknown()).default({}),
});

export const approveExecutionInputSchema = z.object({
  trust: z.boolean().default(false),
});

export type ContentBlock = z.infer<typeof contentBlockSchema>;
export type ToolResult = z.infer<typeof toolResultSchema>;
export type ExecutionProgress = z.infer<typeof executionProgressSchema>;
export type ToolExecutionDto = z.infer<typeof executionSchema>;
