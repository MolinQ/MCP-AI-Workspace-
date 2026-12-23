import { z } from 'zod';
import { executionSchema } from '../executions/execution.schemas.js';
import { llmSelectionSchema } from '../llm/llm.schemas.js';

export const messageRoleSchema = z.enum(['user', 'assistant', 'tool']);
export const messageStatusSchema = z.enum([
  'streaming',
  'complete',
  'error',
  'interrupted',
]);
export const runStatusSchema = z.enum([
  'running',
  'awaiting_approval',
  'completed',
  'failed',
  'cancelled',
  'interrupted',
]);

export type MessageRole = z.infer<typeof messageRoleSchema>;
export type MessageStatus = z.infer<typeof messageStatusSchema>;
export type RunStatus = z.infer<typeof runStatusSchema>;

export const ACTIVE_RUN_STATUSES: readonly RunStatus[] = [
  'running',
  'awaiting_approval',
];

export const toolCallSchema = z.object({
  id: z.string(),
  llmName: z.string(),
  serverId: z.string().nullable(),
  serverName: z.string().nullable(),
  toolName: z.string(),
  arguments: z.string(),
});

export const messageSchema = z.object({
  id: z.string(),
  seq: z.number(),
  conversationId: z.string(),
  runId: z.string().nullable(),
  role: messageRoleSchema,
  content: z.string(),
  toolCalls: z.array(toolCallSchema),
  toolCallId: z.string().nullable(),
  status: messageStatusSchema,
  createdAt: z.string(),
});

export const runSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  status: runStatusSchema,
  model: z.string(),
  error: z.string().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
});

export const conversationSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  title: z.string(),
  preview: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const conversationDetailSchema = z.object({
  conversation: conversationSchema,
  messages: z.array(messageSchema),
  runs: z.array(runSchema),
  executions: z.array(executionSchema),
});

export const conversationInputSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message is empty').max(20_000),
  llm: llmSelectionSchema.optional(),
});

export const retryRunSchema = z.object({
  llm: llmSelectionSchema.optional(),
});

export const sendMessageResponseSchema = z.object({
  message: messageSchema,
  run: runSchema,
});

export const conversationSearchSchema = z.object({
  search: z.string().trim().max(200).optional(),
});

export type ToolCallDto = z.infer<typeof toolCallSchema>;
export type MessageDto = z.infer<typeof messageSchema>;
export type RunDto = z.infer<typeof runSchema>;
export type ConversationDto = z.infer<typeof conversationSchema>;
export type ConversationDetailDto = z.infer<typeof conversationDetailSchema>;
export type SendMessageResponse = z.infer<typeof sendMessageResponseSchema>;
