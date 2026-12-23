export interface SseMessage {
  id: string | null;
  event: string;
  data: string;
}

export function parseSseBuffer(buffer: string): {
  messages: SseMessage[];
  rest: string;
} {
  const normalized = buffer.replace(/\r\n?/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const messages: SseMessage[] = [];

  for (const block of blocks) {
    let id: string | null = null;
    let event = 'message';
    const data: string[] = [];

    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      const separator = line.indexOf(':');
      const field = separator === -1 ? line : line.slice(0, separator);
      const value =
        separator === -1 ? '' : line.slice(separator + 1).replace(/^ /, '');
      if (field === 'data') data.push(value);
      else if (field === 'event') event = value;
      else if (field === 'id') id = value;
    }

    if (data.length > 0) {
      messages.push({ id, event, data: data.join('\n') });
    }
  }

  return { messages, rest };
}
