import {
  toolCallSchema,
  type ConversationDto,
  type MessageDto,
  type MessageRole,
  type MessageStatus,
  type RunDto,
  type RunStatus,
  type ToolCallDto,
} from '@mcp-ai/shared';
import { z } from 'zod';
import type {
  Conversation,
  Message,
  Run,
} from '../../generated/prisma/client.js';

const PREVIEW_LENGTH = 120;
const toolCallsSchema = z.array(toolCallSchema);

export function toToolCalls(value: unknown): ToolCallDto[] {
  const parsed = toolCallsSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function toConversationDto(
  conversation: Conversation & { messages?: Message[] },
): ConversationDto {
  const preview = conversation.messages?.[0]?.content ?? null;
  return {
    id: conversation.id,
    workspaceId: conversation.workspaceId,
    title: conversation.title,
    preview: preview ? preview.slice(0, PREVIEW_LENGTH) : null,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
  };
}

export function toMessageDto(message: Message): MessageDto {
  return {
    id: message.id,
    seq: message.seq,
    conversationId: message.conversationId,
    runId: message.runId,
    role: message.role as MessageRole,
    content: message.content,
    toolCalls: toToolCalls(message.toolCalls),
    toolCallId: message.toolCallId,
    status: message.status as MessageStatus,
    createdAt: message.createdAt.toISOString(),
  };
}

export function toRunDto(run: Run): RunDto {
  return {
    id: run.id,
    conversationId: run.conversationId,
    status: run.status as RunStatus,
    model: run.model,
    error: run.error,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    durationMs: run.finishedAt
      ? run.finishedAt.getTime() - run.startedAt.getTime()
      : null,
  };
}
