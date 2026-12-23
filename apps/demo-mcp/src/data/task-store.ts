import { z } from 'zod';

export const taskStatusSchema = z.enum(['todo', 'in_progress', 'done']);
export const taskPrioritySchema = z.enum(['low', 'medium', 'high']);

export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type TaskPriority = z.infer<typeof taskPrioritySchema>;

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  dueDate: string | null;
  createdAt: string;
}

export interface TaskFilter {
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string;
}

export interface NewTask {
  title: string;
  priority: TaskPriority;
  assignee?: string;
  dueDate?: string;
}

const SEED_TASKS: Omit<Task, 'id' | 'createdAt'>[] = [
  { title: 'Design MCP server onboarding', status: 'done', priority: 'high', assignee: 'Alice', dueDate: '2026-11-10' },
  { title: 'Implement tool approval flow', status: 'in_progress', priority: 'high', assignee: 'Bob', dueDate: '2026-12-05' },
  { title: 'Add JSON result viewer', status: 'in_progress', priority: 'medium', assignee: 'Alice', dueDate: '2026-12-08' },
  { title: 'Write streaming tests', status: 'todo', priority: 'medium', assignee: 'Carol', dueDate: '2026-12-12' },
  { title: 'Polish dark theme', status: 'todo', priority: 'low', assignee: null, dueDate: null },
  { title: 'Prepare demo for review', status: 'todo', priority: 'high', assignee: 'Bob', dueDate: '2026-12-15' },
];

export class TaskStore {
  private readonly tasks = new Map<string, Task>();
  private sequence = 0;

  constructor(seed = SEED_TASKS) {
    seed.forEach((task) => this.insert(task));
  }

  list(filter: TaskFilter = {}): Task[] {
    return [...this.tasks.values()].filter(
      (task) =>
        (!filter.status || task.status === filter.status) &&
        (!filter.priority || task.priority === filter.priority) &&
        (!filter.assignee ||
          task.assignee?.toLowerCase() === filter.assignee.toLowerCase()),
    );
  }

  get(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  create(input: NewTask): Task {
    return this.insert({
      title: input.title,
      priority: input.priority,
      status: 'todo',
      assignee: input.assignee ?? null,
      dueDate: input.dueDate ?? null,
    });
  }

  updateStatus(id: string, status: TaskStatus): Task | undefined {
    const task = this.tasks.get(id);
    if (!task) return undefined;
    const updated = { ...task, status };
    this.tasks.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.tasks.delete(id);
  }

  private insert(task: Omit<Task, 'id' | 'createdAt'>): Task {
    this.sequence += 1;
    const created: Task = {
      ...task,
      id: `TASK-${String(this.sequence).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
    };
    this.tasks.set(created.id, created);
    return created;
  }
}
