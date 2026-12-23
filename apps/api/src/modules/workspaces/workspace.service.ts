import {
  workspaceLayoutSchema,
  type WorkspaceDto,
  type WorkspaceInput,
  type WorkspaceUpdate,
} from '@mcp-ai/shared';
import type { Prisma, Workspace } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { WorkspaceRepository } from './workspace.repository.js';

const DEFAULT_WORKSPACE_NAME = 'My workspace';

function toWorkspaceDto(workspace: Workspace): WorkspaceDto {
  const layout = workspaceLayoutSchema.safeParse(workspace.layout);
  return {
    id: workspace.id,
    name: workspace.name,
    layout: layout.success ? layout.data : {},
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}

export class WorkspaceService {
  private readonly repository: WorkspaceRepository;

  constructor(repository: WorkspaceRepository) {
    this.repository = repository;
  }

  async list(userId: string): Promise<WorkspaceDto[]> {
    const existing = await this.repository.listByUser(userId);
    const workspaces =
      existing.length > 0
        ? existing
        : await this.repository.ensureDefault(userId, DEFAULT_WORKSPACE_NAME);
    return workspaces.map(toWorkspaceDto);
  }

  async create(userId: string, input: WorkspaceInput) {
    return toWorkspaceDto(await this.repository.create(userId, input.name));
  }

  async update(userId: string, id: string, input: WorkspaceUpdate) {
    const current = await this.findOwned(userId, id);
    const layout = input.layout
      ? { ...(current.layout as Record<string, unknown>), ...input.layout }
      : undefined;
    const workspace = await this.repository.update(id, {
      ...(input.name ? { name: input.name } : {}),
      ...(layout ? { layout: layout as Prisma.InputJsonValue } : {}),
    });
    return toWorkspaceDto(workspace);
  }

  async remove(userId: string, id: string) {
    await this.findOwned(userId, id);
    if ((await this.repository.countByUser(userId)) <= 1) {
      throw AppError.badRequest('You need at least one workspace');
    }
    await this.repository.delete(id);
  }

  async findOwned(userId: string, id: string) {
    const workspace = await this.repository.findOwned(userId, id);
    if (!workspace) throw AppError.notFound('Workspace not found');
    return workspace;
  }
}
