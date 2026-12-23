import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { createDemoServer } from './server.js';

const MCP_PATH = '/mcp';

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : undefined;
}

function sendJsonError(res: ServerResponse, status: number, message: string) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }),
  );
}

export function startHttpServer(port: number, host: string) {
  const transports = new Map<string, StreamableHTTPServerTransport>();

  const handleMcp = async (req: IncomingMessage, res: ServerResponse) => {
    const sessionId = req.headers['mcp-session-id'];
    const existing =
      typeof sessionId === 'string' ? transports.get(sessionId) : undefined;

    if (req.method === 'POST') {
      const body = await readJson(req);
      if (existing) {
        await existing.handleRequest(req, res, body);
        return;
      }
      if (!isInitializeRequest(body)) {
        sendJsonError(res, 400, 'No valid session. Send an initialize request first.');
        return;
      }
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          transports.set(id, transport);
        },
      });
      transport.onclose = () => {
        if (transport.sessionId) transports.delete(transport.sessionId);
      };
      await createDemoServer().connect(transport);
      await transport.handleRequest(req, res, body);
      return;
    }

    if (req.method === 'GET' || req.method === 'DELETE') {
      if (!existing) {
        sendJsonError(res, 400, 'Unknown session');
        return;
      }
      await existing.handleRequest(req, res);
      return;
    }

    res.writeHead(405).end();
  };

  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', sessions: transports.size }));
      return;
    }
    if (path !== MCP_PATH) {
      res.writeHead(404).end();
      return;
    }
    handleMcp(req, res).catch((error: unknown) => {
      console.error('MCP request failed', error);
      if (!res.headersSent) sendJsonError(res, 500, 'Internal server error');
    });
  });

  server.listen(port, host, () => {
    console.log(`Demo MCP server listening on http://${host}:${port}${MCP_PATH}`);
  });

  const shutdown = () => {
    transports.forEach((transport) => void transport.close());
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
