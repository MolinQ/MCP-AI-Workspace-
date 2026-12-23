import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { WorkspaceEvent } from '@mcp-ai/shared';

const HEARTBEAT_MS = 15_000;

export const eventsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/', { onRequest: [app.authenticate] }, async (request, reply) => {
    const userId = request.user.sub;
    let eventId = 0;

    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    reply.raw.write('retry: 3000\n\n');

    const send = (event: WorkspaceEvent) => {
      eventId += 1;
      reply.raw.write(`id: ${eventId}\ndata: ${JSON.stringify(event)}\n\n`);
    };

    const unsubscribe = app.services.events.subscribe(userId, send);
    const heartbeat = setInterval(() => {
      reply.raw.write(': ping\n\n');
    }, HEARTBEAT_MS);

    request.raw.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });
};
