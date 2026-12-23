import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  taskPrioritySchema,
  taskStatusSchema,
  type TaskStore,
} from '../data/task-store.js';
import { errorResult, jsonResult } from '../lib/results.js';

const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  assignee: z.string().nullable(),
  dueDate: z.string().nullable(),
  createdAt: z.string(),
});

export function registerTaskTools(server: McpServer, store: TaskStore) {
  server.registerTool(
    'list_tasks',
    {
      title: 'List tasks',
      description:
        'List project tasks. Optionally filter by status, priority or assignee.',
      inputSchema: {
        status: taskStatusSchema.optional().describe('Only tasks with this status'),
        priority: taskPrioritySchema.optional().describe('Only tasks with this priority'),
        assignee: z.string().optional().describe('Only tasks assigned to this person'),
      },
      outputSchema: { tasks: z.array(taskSchema) },
      annotations: { readOnlyHint: true },
    },
    async (filter) => {
      const tasks = store.list(filter);
      return jsonResult(tasks, { tasks });
    },
  );

  server.registerTool(
    'create_task',
    {
      title: 'Create task',
      description: 'Create a new project task with status "todo".',
      inputSchema: {
        title: z.string().min(3).max(120).describe('Short task title'),
        priority: taskPrioritySchema.default('medium').describe('Task priority'),
        assignee: z.string().optional().describe('Person responsible for the task'),
        dueDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe('Due date in YYYY-MM-DD format'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (input) => jsonResult(store.create(input)),
  );

  server.registerTool(
    'update_task_status',
    {
      title: 'Update task status',
      description: 'Move a task to another status.',
      inputSchema: {
        id: z.string().describe('Task id, for example TASK-001'),
        status: taskStatusSchema.describe('New status'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    async ({ id, status }) => {
      const task = store.updateStatus(id, status);
      return task ? jsonResult(task) : errorResult(`Task ${id} not found`);
    },
  );

  server.registerTool(
    'delete_task',
    {
      title: 'Delete task',
      description: 'Permanently delete a task.',
      inputSchema: { id: z.string().describe('Task id, for example TASK-001') },
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    async ({ id }) =>
      store.delete(id)
        ? jsonResult({ deleted: id })
        : errorResult(`Task ${id} not found`),
  );
}
