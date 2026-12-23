import { basename, extname } from 'node:path';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { AppError } from '../../common/errors/app-error.js';
import type { ServerConfig } from './mcp.types.js';

const STDERR_LIMIT = 4000;

export interface TransportCandidate {
  label: string;
  create: () => Transport;
  diagnostics: () => string | null;
}

export class TransportFactory {
  private readonly allowedCommands: Set<string>;

  constructor(allowedCommands: string[]) {
    this.allowedCommands = new Set(
      allowedCommands.map((command) => command.trim().toLowerCase()),
    );
  }

  assertCommandAllowed(command: string) {
    const name = basename(command, extname(command)).toLowerCase();
    if (!this.allowedCommands.has(name)) {
      throw AppError.badRequest(
        `Command "${command}" is not allowed. Allowed commands: ${[
          ...this.allowedCommands,
        ].join(', ')}`,
        [{ path: 'command', message: 'This command is not in the allowlist' }],
      );
    }
  }

  candidates(config: ServerConfig): TransportCandidate[] {
    if (config.transport === 'stdio') {
      return [this.stdioCandidate(config)];
    }
    const url = new URL(config.url ?? '');
    const requestInit = { headers: config.headers };
    return [
      {
        label: 'Streamable HTTP',
        create: () => new StreamableHTTPClientTransport(url, { requestInit }),
        diagnostics: () => null,
      },
      {
        label: 'SSE',
        create: () => new SSEClientTransport(url, { requestInit }),
        diagnostics: () => null,
      },
    ];
  }

  private stdioCandidate(config: ServerConfig): TransportCandidate {
    let stderr = '';
    return {
      label: 'stdio',
      create: () => {
        this.assertCommandAllowed(config.command ?? '');
        stderr = '';
        const transport = new StdioClientTransport({
          command: config.command ?? '',
          args: config.args,
          env: { ...getDefaultEnvironment(), ...config.env },
          stderr: 'pipe',
        });
        transport.stderr?.on('data', (chunk: Buffer) => {
          stderr = (stderr + chunk.toString('utf8')).slice(-STDERR_LIMIT);
        });
        return transport;
      },
      diagnostics: () => stderr.trim() || null,
    };
  }
}
