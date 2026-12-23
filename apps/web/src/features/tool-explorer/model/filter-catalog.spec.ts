import { describe, expect, it } from 'vitest';
import type { ResourceDto, ToolDto } from '@mcp-ai/shared';
import { groupCatalog } from './filter-catalog';

const tool = (overrides: Partial<ToolDto>): ToolDto => ({
  serverId: 's1',
  serverName: 'Demo',
  name: 'list_tasks',
  title: null,
  description: 'List project tasks',
  inputSchema: {},
  annotations: null,
  policy: 'ask',
  ...overrides,
});

const resource: ResourceDto = {
  serverId: 's2',
  serverName: 'Files',
  uri: 'file:///notes.md',
  name: 'notes',
  title: null,
  description: null,
  mimeType: 'text/markdown',
};

const tools = [
  tool({}),
  tool({ name: 'delete_task', description: 'Delete a task', policy: 'blocked' }),
  tool({ serverId: 's2', serverName: 'Files', name: 'read_file', description: 'Read a file' }),
];

describe('groupCatalog', () => {
  it('groups tools and resources by server sorted by name', () => {
    const groups = groupCatalog(tools, [resource], { search: '', serverId: '', policy: '' });
    expect(groups.map((group) => group.serverName)).toEqual(['Demo', 'Files']);
    expect(groups[1]?.resources).toHaveLength(1);
  });

  it('searches names and descriptions case-insensitively', () => {
    const groups = groupCatalog(tools, [resource], { search: 'TASK', serverId: '', policy: '' });
    expect(groups.flatMap((group) => group.tools.map((entry) => entry.name))).toEqual([
      'list_tasks',
      'delete_task',
    ]);
  });

  it('filters by server and permission', () => {
    const byServer = groupCatalog(tools, [resource], { search: '', serverId: 's2', policy: '' });
    expect(byServer).toHaveLength(1);
    const blocked = groupCatalog(tools, [resource], { search: '', serverId: '', policy: 'blocked' });
    expect(blocked.flatMap((group) => group.tools).map((entry) => entry.name)).toEqual(['delete_task']);
    expect(blocked.flatMap((group) => group.resources)).toHaveLength(0);
  });
});
