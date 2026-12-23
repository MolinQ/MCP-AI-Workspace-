import type { CatalogTool } from '../tools/tool-catalog.service.js';
import type { LlmToolDefinition } from '../llm/llm.client.js';

const MAX_NAME_LENGTH = 64;
const SERVER_PREFIX_LENGTH = 24;
const DESCRIPTION_LIMIT = 600;

export interface ToolBinding {
  llmName: string;
  serverId: string;
  serverName: string;
  toolName: string;
  definition: LlmToolDefinition;
}

export function sanitizeName(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '') || 'tool'
  );
}

function normalizeParameters(schema: Record<string, unknown>) {
  const parameters: Record<string, unknown> = {
    type: 'object',
    properties: {},
    ...schema,
  };
  delete parameters['$schema'];
  return parameters;
}

export function bindTools(catalog: CatalogTool[]): Map<string, ToolBinding> {
  const bindings = new Map<string, ToolBinding>();

  for (const entry of catalog) {
    if (entry.policy === 'blocked') continue;
    const prefix = sanitizeName(entry.serverName).slice(0, SERVER_PREFIX_LENGTH);
    const base = `${prefix}__${sanitizeName(entry.tool.name)}`.slice(
      0,
      MAX_NAME_LENGTH,
    );
    let llmName = base;
    let suffix = 2;
    while (bindings.has(llmName)) {
      const tail = `_${suffix}`;
      llmName = `${base.slice(0, MAX_NAME_LENGTH - tail.length)}${tail}`;
      suffix += 1;
    }
    const description = [entry.tool.title, entry.tool.description]
      .filter(Boolean)
      .join(': ')
      .slice(0, DESCRIPTION_LIMIT);

    bindings.set(llmName, {
      llmName,
      serverId: entry.serverId,
      serverName: entry.serverName,
      toolName: entry.tool.name,
      definition: {
        name: llmName,
        description: `[${entry.serverName}] ${description || entry.tool.name}`,
        parameters: normalizeParameters(
          entry.tool.inputSchema as Record<string, unknown>,
        ),
      },
    });
  }

  return bindings;
}
