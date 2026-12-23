import type { ResourceDto, ToolDto, ToolPolicy } from '@mcp-ai/shared';

export interface CatalogFilter {
  search: string;
  serverId: string;
  policy: ToolPolicy | '';
}

export interface ServerGroup {
  serverId: string;
  serverName: string;
  tools: ToolDto[];
  resources: ResourceDto[];
}

function matches(search: string, ...values: (string | null)[]) {
  if (!search) return true;
  const needle = search.toLowerCase();
  return values.some((value) => value?.toLowerCase().includes(needle));
}

export function groupCatalog(
  tools: ToolDto[],
  resources: ResourceDto[],
  filter: CatalogFilter,
): ServerGroup[] {
  const search = filter.search.trim();
  const groups = new Map<string, ServerGroup>();

  const groupFor = (serverId: string, serverName: string) => {
    let group = groups.get(serverId);
    if (!group) {
      group = { serverId, serverName, tools: [], resources: [] };
      groups.set(serverId, group);
    }
    return group;
  };

  for (const tool of tools) {
    if (filter.serverId && tool.serverId !== filter.serverId) continue;
    if (filter.policy && tool.policy !== filter.policy) continue;
    if (!matches(search, tool.name, tool.title, tool.description)) continue;
    groupFor(tool.serverId, tool.serverName).tools.push(tool);
  }

  if (!filter.policy) {
    for (const resource of resources) {
      if (filter.serverId && resource.serverId !== filter.serverId) continue;
      if (!matches(search, resource.name, resource.title, resource.uri, resource.description)) {
        continue;
      }
      groupFor(resource.serverId, resource.serverName).resources.push(resource);
    }
  }

  return [...groups.values()].sort((a, b) => a.serverName.localeCompare(b.serverName));
}
