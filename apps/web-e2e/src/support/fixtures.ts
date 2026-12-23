import { randomUUID } from 'node:crypto';
import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';

export const DEMO_MCP_URL = process.env['DEMO_MCP_URL'] ?? 'http://localhost:4100/mcp';

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

interface Session {
  api: APIRequestContext;
  user: TestUser;
}

interface Fixtures {
  session: Session;
  authedPage: Page;
}

export const test = base.extend<Fixtures>({
  session: async ({ playwright, baseURL }, use) => {
    const user: TestUser = {
      name: 'E2E Tester',
      email: `e2e-${randomUUID()}@test.dev`,
      password: 'e2e-password-123',
    };
    const api = await playwright.request.newContext({ baseURL });
    const response = await api.post('/api/auth/register', { data: user });
    expect(response.status()).toBe(201);
    await use({ api, user });
    await api.dispose();
  },
  authedPage: async ({ browser, session }, use) => {
    const context = await browser.newContext({ storageState: await session.api.storageState() });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect };

export async function addDemoServer(api: APIRequestContext, name = 'Demo Tools') {
  const response = await api.post('/api/servers', {
    data: { name, transport: 'http', url: DEMO_MCP_URL, enabled: true },
  });
  expect(response.status()).toBe(201);
  const server = (await response.json()) as { id: string };
  await expect
    .poll(async () => {
      const current = await api.get(`/api/servers/${server.id}`);
      return ((await current.json()) as { status: string }).status;
    }, { timeout: 30_000 })
    .toBe('connected');
  return server;
}

export async function openSidebarTab(page: Page, name: 'Chats' | 'Servers' | 'Tools') {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}

export async function startConversation(page: Page) {
  await page.goto('/');
  await openSidebarTab(page, 'Chats');
  await page.getByRole('button', { name: 'New conversation' }).first().click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/c\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Start the conversation' })).toBeVisible();
}
