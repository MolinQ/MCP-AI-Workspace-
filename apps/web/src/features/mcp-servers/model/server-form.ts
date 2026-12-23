import { z } from 'zod';
import {
  serverInputSchema,
  transportTypeSchema,
  type McpServerDto,
  type ServerPayload,
} from '@mcp-ai/shared';

export const serverFormSchema = z.object({
  name: z.string(),
  transport: transportTypeSchema,
  command: z.string(),
  argsText: z.string(),
  envText: z.string(),
  url: z.string(),
  headersText: z.string(),
  enabled: z.boolean(),
});

export type ServerFormValues = z.infer<typeof serverFormSchema>;

export const EMPTY_SERVER_FORM: ServerFormValues = {
  name: '',
  transport: 'http',
  command: '',
  argsText: '',
  envText: '',
  url: '',
  headersText: '',
  enabled: true,
};

export const SERVER_PRESETS: { label: string; values: Partial<ServerFormValues> }[] = [
  {
    label: 'Demo Tools (HTTP)',
    values: { name: 'Demo Tools', transport: 'http', url: 'http://localhost:4100/mcp' },
  },
  {
    label: 'Everything (npx)',
    values: {
      name: 'Everything',
      transport: 'stdio',
      command: 'npx',
      argsText: '-y\n@modelcontextprotocol/server-everything',
    },
  },
  {
    label: 'Fetch (uvx)',
    values: { name: 'Fetch', transport: 'stdio', command: 'uvx', argsText: 'mcp-server-fetch' },
  },
];

export function parseLines(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function parseKeyValueLines(
  text: string,
  separator: '=' | ':',
): { value: Record<string, string>; invalidLine: string | null } {
  const value: Record<string, string> = {};
  for (const line of parseLines(text)) {
    const index = line.indexOf(separator);
    if (index <= 0) return { value, invalidLine: line };
    value[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }
  return { value, invalidLine: null };
}

function formatKeyValue(record: Record<string, string>, separator: string) {
  return Object.entries(record)
    .map(([key, value]) => `${key}${separator}${value}`)
    .join('\n');
}

export function serverToFormValues(server: McpServerDto): ServerFormValues {
  return {
    name: server.name,
    transport: server.transport,
    command: server.command ?? '',
    argsText: server.args.join('\n'),
    envText: formatKeyValue(server.env, '='),
    url: server.url ?? '',
    headersText: formatKeyValue(server.headers, ': '),
    enabled: server.enabled,
  };
}

export type ServerFormResult =
  | { ok: true; payload: ServerPayload }
  | { ok: false; errors: { field: keyof ServerFormValues; message: string }[] };

export function formValuesToPayload(values: ServerFormValues): ServerFormResult {
  const env = parseKeyValueLines(values.envText, '=');
  const headers = parseKeyValueLines(values.headersText, ':');
  const errors: { field: keyof ServerFormValues; message: string }[] = [];

  if (values.transport === 'stdio' && env.invalidLine) {
    errors.push({ field: 'envText', message: `Use KEY=value format: "${env.invalidLine}"` });
  }
  if (values.transport === 'http' && headers.invalidLine) {
    errors.push({ field: 'headersText', message: `Use Name: value format: "${headers.invalidLine}"` });
  }

  const parsed = serverInputSchema.safeParse({
    name: values.name,
    transport: values.transport,
    command: values.command || undefined,
    args: parseLines(values.argsText),
    env: env.value,
    url: values.url || undefined,
    headers: headers.value,
    enabled: values.enabled,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === 'name' || field === 'command' || field === 'url') {
        errors.push({ field, message: issue.message });
      }
    }
  }

  if (errors.length > 0 || !parsed.success) {
    return { ok: false, errors };
  }
  return { ok: true, payload: parsed.data };
}
