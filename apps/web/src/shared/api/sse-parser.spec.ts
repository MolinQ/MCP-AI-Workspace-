import { describe, expect, it } from 'vitest';
import { parseSseBuffer } from './sse-parser';

describe('parseSseBuffer', () => {
  it('parses complete events and keeps the incomplete tail', () => {
    const { messages, rest } = parseSseBuffer('id: 1\ndata: {"a":1}\n\ndata: {"b"');
    expect(messages).toEqual([{ id: '1', event: 'message', data: '{"a":1}' }]);
    expect(rest).toBe('data: {"b"');
  });

  it('ignores comments and joins multi-line data', () => {
    const { messages } = parseSseBuffer(': ping\n\nevent: update\ndata: line1\ndata: line2\n\n');
    expect(messages).toEqual([{ id: null, event: 'update', data: 'line1\nline2' }]);
  });

  it('normalizes CRLF line endings', () => {
    const { messages } = parseSseBuffer('data: x\r\n\r\n');
    expect(messages[0]?.data).toBe('x');
  });
});
