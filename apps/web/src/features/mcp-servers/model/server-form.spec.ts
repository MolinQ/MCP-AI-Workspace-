import { describe, expect, it } from 'vitest';
import {
  EMPTY_SERVER_FORM,
  formValuesToPayload,
  parseKeyValueLines,
} from './server-form';

describe('parseKeyValueLines', () => {
  it('parses key/value pairs and reports invalid lines', () => {
    expect(parseKeyValueLines('A=1\n B = two \n', '=')).toEqual({
      value: { A: '1', B: 'two' },
      invalidLine: null,
    });
    expect(parseKeyValueLines('broken', '=').invalidLine).toBe('broken');
  });
});

describe('formValuesToPayload', () => {
  it('builds an stdio payload with args and env', () => {
    const result = formValuesToPayload({
      ...EMPTY_SERVER_FORM,
      name: 'Files',
      transport: 'stdio',
      command: 'npx',
      argsText: '-y\n@modelcontextprotocol/server-filesystem\n',
      envText: 'DEBUG=1',
    });
    expect(result).toEqual({
      ok: true,
      payload: expect.objectContaining({
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem'],
        env: { DEBUG: '1' },
      }),
    });
  });

  it('requires a valid URL for http servers', () => {
    const result = formValuesToPayload({ ...EMPTY_SERVER_FORM, name: 'Remote', url: 'not a url' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.field).toBe('url');
  });

  it('validates header format', () => {
    const result = formValuesToPayload({
      ...EMPTY_SERVER_FORM,
      name: 'Remote',
      url: 'http://localhost:4100/mcp',
      headersText: 'Authorization Bearer x',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.field).toBe('headersText');
  });
});
