import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { startHttpServer } from './http-server.js';
import { createDemoServer } from './server.js';

if (process.argv.includes('--stdio')) {
  await createDemoServer().connect(new StdioServerTransport());
} else {
  startHttpServer(
    Number(process.env.PORT ?? 4100),
    process.env.HOST ?? '0.0.0.0',
  );
}
