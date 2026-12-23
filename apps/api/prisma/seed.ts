import 'dotenv/config';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const DEMO_USER = {
  email: 'demo@local.dev',
  name: 'Demo User',
  password: 'demo12345',
};

const demoMcpUrl = process.env['DEMO_MCP_URL'] ?? 'http://localhost:4100/mcp';
const sandboxDir = resolve(process.env['MCP_SANDBOX_DIR'] ?? '../../sandbox');
const filesystemServerEntry = createRequire(import.meta.url).resolve(
  '@modelcontextprotocol/server-filesystem/dist/index.js',
);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL'] }),
});

async function seedDemoUser() {
  const user = await prisma.user.upsert({
    where: { email: DEMO_USER.email },
    update: {},
    create: {
      email: DEMO_USER.email,
      name: DEMO_USER.name,
      passwordHash: await hash(DEMO_USER.password),
    },
  });

  if ((await prisma.workspace.count({ where: { userId: user.id } })) === 0) {
    await prisma.workspace.create({
      data: { userId: user.id, name: 'Demo workspace' },
    });
  }

  await prisma.mcpServer.upsert({
    where: { userId_name: { userId: user.id, name: 'Demo Tools' } },
    update: { url: demoMcpUrl },
    create: {
      userId: user.id,
      name: 'Demo Tools',
      transport: 'http',
      url: demoMcpUrl,
    },
  });

  await prisma.mcpServer.upsert({
    where: { userId_name: { userId: user.id, name: 'Filesystem' } },
    update: { command: 'node', args: [filesystemServerEntry, sandboxDir] },
    create: {
      userId: user.id,
      name: 'Filesystem',
      transport: 'stdio',
      command: 'node',
      args: [filesystemServerEntry, sandboxDir],
    },
  });
}

try {
  await seedDemoUser();
  console.log(`Seeded demo user ${DEMO_USER.email} / ${DEMO_USER.password}`);
} finally {
  await prisma.$disconnect();
}
