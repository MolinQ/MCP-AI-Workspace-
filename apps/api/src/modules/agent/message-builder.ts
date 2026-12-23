import type { MessageDto } from '@mcp-ai/shared';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

export const INTERRUPTED_TOOL_RESULT =
  'This tool call did not complete because the execution was interrupted.';

const DEFAULT_HISTORY_LIMIT = 40;

function trimHistory(messages: MessageDto[], limit: number) {
  if (messages.length <= limit) return messages;
  const tail = messages.slice(-limit);
  const firstUser = tail.findIndex((message) => message.role === 'user');
  return firstUser > 0 ? tail.slice(firstUser) : tail;
}

export function buildChatMessages(
  systemPrompt: string,
  history: MessageDto[],
  limit = DEFAULT_HISTORY_LIMIT,
): ChatCompletionMessageParam[] {
  const toolResults = new Map(
    history
      .filter((message) => message.role === 'tool' && message.toolCallId)
      .map((message) => [message.toolCallId as string, message.content]),
  );

  const result: ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
  ];

  for (const message of trimHistory(history, limit)) {
    if (message.role === 'user') {
      result.push({ role: 'user', content: message.content });
      continue;
    }
    if (message.role !== 'assistant') continue;

    if (message.toolCalls.length === 0) {
      if (message.content.trim()) {
        result.push({ role: 'assistant', content: message.content });
      }
      continue;
    }

    result.push({
      role: 'assistant',
      content: message.content || null,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function' as const,
        function: { name: call.llmName, arguments: call.arguments || '{}' },
      })),
    });
    for (const call of message.toolCalls) {
      result.push({
        role: 'tool',
        tool_call_id: call.id,
        content: toolResults.get(call.id) ?? INTERRUPTED_TOOL_RESULT,
      });
    }
  }

  return result;
}
