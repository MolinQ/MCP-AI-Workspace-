import fp from 'fastify-plugin';
import { createContainer, type Container } from '../container.js';

declare module 'fastify' {
  interface FastifyInstance {
    services: Container;
  }
}

export const servicesPlugin = fp(
  async (app) => {
    const services = createContainer({
      prisma: app.prisma,
      config: app.config,
      logger: app.log,
    });
    app.decorate('services', services);
    app.addHook('onReady', async () => {
      void services.bootstrap().catch((error: unknown) => {
        app.log.error({ err: error }, 'Failed to bootstrap services');
      });
    });
    app.addHook('preClose', async () => {
      await services.shutdown();
    });
  },
  { name: 'services', dependencies: ['config', 'prisma'] },
);
