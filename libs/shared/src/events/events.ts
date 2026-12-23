import type {
  ConversationDto,
  MessageDto,
  RunDto,
} from '../chat/chat.schemas.js';
import type { ToolExecutionDto } from '../executions/execution.schemas.js';
import type { McpServerDto } from '../mcp/mcp.schemas.js';

export type WorkspaceEvent =
  | { type: 'server.updated'; server: McpServerDto }
  | { type: 'server.removed'; serverId: string }
  | { type: 'execution.updated'; execution: ToolExecutionDto }
  | { type: 'run.updated'; run: RunDto }
  | { type: 'message.created'; message: MessageDto }
  | { type: 'message.updated'; message: MessageDto }
  | {
      type: 'message.delta';
      conversationId: string;
      messageId: string;
      delta: string;
    }
  | { type: 'conversation.updated'; conversation: ConversationDto };

export type WorkspaceEventType = WorkspaceEvent['type'];
