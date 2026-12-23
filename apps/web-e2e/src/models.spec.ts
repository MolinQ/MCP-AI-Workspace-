import type { Page } from '@playwright/test';
import { expect, startConversation, test } from './support/fixtures';

const local = {
  id: 'local',
  name: 'Local model',
  baseUrl: 'http://localhost:11434/v1',
  configured: true,
  apiKeyVariable: null,
  available: true,
  error: null,
  defaultModel: 'qwen2.5:7b',
  models: [{ id: 'qwen2.5:7b', installed: true }],
};
const cloud = {
  ...local,
  id: 'cloud',
  name: 'OpenRouter',
  baseUrl: 'https://openrouter.ai/api/v1',
  configured: false,
  apiKeyVariable: 'CLOUD_LLM_API_KEY',
  available: false,
  defaultModel: 'vendor/a',
  models: [
    { id: 'vendor/a', installed: null },
    { id: 'vendor/b:free', installed: null },
  ],
};

async function mockProviders(page: Page, providers: unknown[]) {
  await page.route('**/api/llm/providers', (route) => route.fulfill({ json: providers }));
}

test.describe('model selection', () => {
  test('offers cloud models without a key but explains how to enable them', async ({
    authedPage: page,
  }) => {
    await mockProviders(page, [local, cloud]);
    await startConversation(page);
    const selector = page.getByLabel('AI model');
    await expect(selector).toHaveValue('local:qwen2.5:7b');
    await page.getByLabel('Message the assistant').fill('Hello');
    await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();

    await selector.selectOption('cloud:vendor/b:free');
    await expect(page.getByText('CLOUD_LLM_API_KEY')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();

    await page.reload();
    await expect(selector).toHaveValue('cloud:vendor/b:free');
    await selector.selectOption('local:qwen2.5:7b');
    await expect(page.getByText('CLOUD_LLM_API_KEY')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  });

  test('sends the selected cloud model with the message', async ({ authedPage: page }) => {
    await mockProviders(page, [local, { ...cloud, configured: true, available: true }]);
    await page.route('**/api/conversations/*/messages', (route) =>
      route.fulfill({
        status: 400,
        json: { error: { code: 'BAD_REQUEST', message: 'Stopped by the test' } },
      }),
    );
    await startConversation(page);
    await page.getByLabel('AI model').selectOption('cloud:vendor/a');
    await page.getByLabel('Message the assistant').fill('Hello');
    const request = page.waitForRequest('**/api/conversations/*/messages');
    await page.getByRole('button', { name: 'Send message' }).click();
    expect((await request).postDataJSON()).toEqual({
      content: 'Hello',
      llm: { provider: 'cloud', model: 'vendor/a' },
    });
    await expect(page.getByText('Stopped by the test')).toBeVisible();
    await expect(page.getByLabel('Message the assistant')).toHaveValue('Hello');
  });
});
