import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { Resource, Tool } from '@modelcontextprotocol/sdk/types.js';
import type {
  ServerCapabilities,
  ServerStatus,
  TransportType,
} from '@mcp-ai/shared';

export interface ServerConfig {
  id: string;
  userId: string;
  name: string;
  transport: TransportType;
  command: string | null;
  args: string[];
  env: Record<string, string>;
  url: string | null;
  headers: Record<string, string>;
}

export interface ConnectionSnapshot {
  status: ServerStatus;
  error: string | null;
  capabilities: ServerCapabilities | null;
  serverInfo: { name: string; version: string } | null;
  instructions: string | null;
  tools: Tool[];
  resources: Resource[];
  connectedAt: Date | null;
}

export interface Connection extends ConnectionSnapshot {
  config: ServerConfig;
  client: Client | null;
  generation: number;
  reconnectAttempts: number;
  reconnectTimer: NodeJS.Timeout | null;
}

export const DISCONNECTED_SNAPSHOT: ConnectionSnapshot = {
  status: 'disconnected',
  error: null,
  capabilities: null,
  serverInfo: null,
  instructions: null,
  tools: [],
  resources: [],
  connectedAt: null,
};
