import type { ConversationDetailDto, ConversationDto } from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { EventBus } from '../events/event-bus.js';
import type { ExecutionService } from '../executions/execution.service.js';
import type { WorkspaceService } from '../workspaces/workspace.service.js';
import {
  toConversationDto,
  toMessageDto,
  toRunDto,
} from './conversation.mapper.js';
import type { ConversationRepository } from './conversation.repository.js';
import type { MessageRepository } from './message.repository.js';
import type { RunRepository } from './run.repository.js';

export const DEFAULT_CONVERSATION_TITLE = 'New conversation';
const AUTO_TITLE_LENGTH = 60;

export interface ConversationRunControl {
  cancelConversationRuns(conversationId: string): Promise<void>;
}

interface ConversationServiceDeps {
  conversations: ConversationRepository;
  messages: MessageRepository;
  runs: RunRepository;
  executions: ExecutionService;
  workspaces: WorkspaceService;
  events: EventBus;
}

export class ConversationService {
  private readonly deps: ConversationServiceDeps;
  private runControl: ConversationRunControl | null = null;

  constructor(deps: ConversationServiceDeps) {
    this.deps = deps;
  }

  setRunControl(runControl: ConversationRunControl) {
    this.runControl = runControl;
  }

  async list(userId: string, workspaceId: string, search?: string) {
    await this.deps.workspaces.findOwned(userId, workspaceId);
    const rows = await this.deps.conversations.list(workspaceId, search);
    return rows.map(toConversationDto);
  }

  async create(userId: string, workspaceId: string, title?: string) {
    await this.deps.workspaces.findOwned(userId, workspaceId);
    const conversation = await this.deps.conversations.create(
      userId,
      workspaceId,
      title ?? DEFAULT_CONVERSATION_TITLE,
    );
    return toConversationDto(conversation);
  }

  async rename(userId: string, id: string, title: string) {
    await this.findOwned(userId, id);
    const updated = await this.deps.conversations.update(id, { title });
    const dto = toConversationDto(updated);
    this.publish(userId, dto);
    return dto;
  }

  async remove(userId: string, id: string) {
    await this.findOwned(userId, id);
    await this.runControl?.cancelConversationRuns(id);
    await this.deps.conversations.delete(id);
  }

  async getDetail(userId: string, id: string): Promise<ConversationDetailDto> {
    const conversation = await this.findOwned(userId, id);
    const [messages, runs, executions] = await Promise.all([
      this.deps.messages.listByConversation(id),
      this.deps.runs.listByConversation(id),
      this.deps.executions.listForConversation(id),
    ]);
    return {
      conversation: toConversationDto(conversation),
      messages: messages.map(toMessageDto),
      runs: runs.map(toRunDto),
      executions,
    };
  }

  async touch(userId: string, id: string, firstMessage?: string) {
    const conversation = await this.findOwned(userId, id);
    const shouldTitle =
      firstMessage && conversation.title === DEFAULT_CONVERSATION_TITLE;
    const updated = await this.deps.conversations.update(
      id,
      shouldTitle ? { title: this.autoTitle(firstMessage) } : {},
    );
    this.publish(userId, toConversationDto(updated));
  }

  async findOwned(userId: string, id: string) {
    const conversation = await this.deps.conversations.findOwned(userId, id);
    if (!conversation) throw AppError.notFound('Conversation not found');
    return conversation;
  }

  private autoTitle(message: string) {
    const singleLine = message.replace(/\s+/g, ' ').trim();
    return singleLine.length > AUTO_TITLE_LENGTH
      ? `${singleLine.slice(0, AUTO_TITLE_LENGTH - 1)}…`
      : singleLine;
  }

  private publish(userId: string, conversation: ConversationDto) {
    this.deps.events.publish(userId, {
      type: 'conversation.updated',
      conversation,
    });
  }
}
