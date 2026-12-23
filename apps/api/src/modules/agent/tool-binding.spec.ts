import { describe, expect, it } from 'vitest';
import type { CatalogTool } from '../tools/tool-catalog.service.js';
import { bindTools, sanitizeName } from './tool-binding.js';

function entry(serverName: string, name: string, policy: CatalogTool['policy'] = 'ask'): CatalogTool {
  return {
    serverId: `id-${serverName}`,
    serverName,
    policy,
    tool: {
      name,
      description: `${name} description`,
      inputSchema: { type: 'object', $schema: 'http://json-schema.org/draft-07/schema#' },
    },
  };
}

describe('sanitizeName', () => {
  it('produces LLM-safe identifiers', () => {
    expect(sanitizeName('Demo Tools!')).toBe('demo_tools');
    expect(sanitizeName('***')).toBe('tool');
  });
});

describe('bindTools', () => {
  it('prefixes tools with their server and keeps a reverse mapping', () => {
    const bindings = bindTools([entry('Demo Tools', 'list_tasks')]);
    const binding = bindings.get('demo_tools__list_tasks');
    expect(binding).toMatchObject({ serverId: 'id-Demo Tools', toolName: 'list_tasks' });
    expect(binding?.definition.parameters).not.toHaveProperty('$schema');
    expect(binding?.definition.description).toContain('[Demo Tools]');
  });

  it('skips blocked tools', () => {
    expect(bindTools([entry('Demo', 'delete', 'blocked')]).size).toBe(0);
  });

  it('resolves name collisions and respects the 64 character limit', () => {
    const long = 'x'.repeat(80);
    const bindings = bindTools([entry('A', long), entry('a', long)]);
    const names = [...bindings.keys()];
    expect(new Set(names).size).toBe(2);
    names.forEach((name) => expect(name.length).toBeLessThanOrEqual(64));
  });
});
