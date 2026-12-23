import {
  ResourceTemplate,
  type McpServer,
} from '@modelcontextprotocol/sdk/server/mcp.js';
import type { TaskStore } from './data/task-store.js';

const GUIDE = `# Demo MCP server

This server exists to exercise every feature of MCP AI Workspace.

| Tool | What it shows |
| --- | --- |
| \`list_tasks\` | Tabular results and structured content |
| \`create_task\`, \`delete_task\` | Approval flow for actions with side effects |
| \`generate_report\` | Markdown and code rendering |
| \`slow_operation\` | Progress reporting and cancellation |
| \`flaky_operation\` | Error handling and retries |
| \`calculate\`, \`get_weather\` | Simple JSON results |
`;

export function registerResources(server: McpServer, store: TaskStore) {
  server.registerResource(
    'guide',
    'demo://guide',
    {
      title: 'Server guide',
      description: 'What every demo tool is for',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: GUIDE }],
    }),
  );

  server.registerResource(
    'tasks',
    'demo://tasks',
    {
      title: 'All tasks',
      description: 'Snapshot of all tasks as JSON',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(store.list(), null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    'task',
    new ResourceTemplate('demo://tasks/{id}', {
      list: async () => ({
        resources: store.list().map((task) => ({
          uri: `demo://tasks/${task.id}`,
          name: task.id,
          title: task.title,
          mimeType: 'application/json',
        })),
      }),
    }),
    {
      title: 'Task',
      description: 'A single task by id',
      mimeType: 'application/json',
    },
    async (uri, { id }) => {
      const task = store.get(String(id));
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(task ?? { error: `Task ${id} not found` }, null, 2),
          },
        ],
      };
    },
  );
}
