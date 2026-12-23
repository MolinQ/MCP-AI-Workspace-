import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { TaskStore } from './data/task-store.js';
import { registerResources } from './resources.js';
import { registerTaskTools } from './tools/task.tools.js';
import { registerUtilityTools } from './tools/utility.tools.js';

const store = new TaskStore();

export function createDemoServer() {
  const server = new McpServer(
    { name: 'demo-tools', title: 'Demo Tools', version: '1.0.0' },
    {
      instructions:
        'Demo server with a task tracker, weather, calculator, reports and test utilities.',
    },
  );

  registerTaskTools(server, store);
  registerUtilityTools(server);
  registerResources(server, store);

  return server;
}
