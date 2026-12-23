import type { Page } from '@playwright/test';
import { addDemoServer, expect, startConversation, test } from './support/fixtures';

const LLM_TIMEOUT = 8 * 60_000;

async function send(page: Page, text: string) {
  await page.getByLabel('Message the assistant').fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
}

test.describe('AI assistant', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ session }) => {
    await addDemoServer(session.api);
  });

  test('asks for approval, runs the tool and records the full timeline', async ({ authedPage: page }) => {
    await startConversation(page);
    await send(page, 'Use the calculate tool to compute (17*23)+4 and reply with the number.');

    const log = page.getByRole('log', { name: 'Conversation' });
    await expect(log.getByText('Use the calculate tool')).toBeVisible();
    await expect(page.getByText('Waiting for your approval')).toBeVisible({ timeout: LLM_TIMEOUT });
    const card = log.getByRole('article', { name: 'Tool call calculate' });
    await expect(card.getByText('Awaiting approval')).toBeVisible();
    await card.getByRole('button', { name: 'Approve' }).click();

    await expect(card.getByText('Succeeded')).toBeVisible();
    await expect(log.getByText(/395/).last()).toBeVisible({ timeout: LLM_TIMEOUT });
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: LLM_TIMEOUT });

    await page.getByRole('tab', { name: 'Timeline' }).click();
    const timeline = page.getByRole('tabpanel', { name: 'Timeline' });
    for (const step of ['User request', 'AI selected 1 tool', 'Approved calculate', 'Demo Tools.calculate()', 'AI response', 'Run completed']) {
      await expect(timeline.getByText(step, { exact: true })).toBeVisible();
    }

    await timeline.getByRole('button', { name: /Demo Tools\.calculate\(\)/ }).click();
    const inspector = page.getByRole('tabpanel', { name: 'Inspector' });
    await expect(inspector.getByRole('heading', { name: 'Arguments' })).toBeVisible();
    await expect(inspector.getByText('395', { exact: true })).toBeVisible();
  });

  test('respects rejected tool calls', async ({ authedPage: page }) => {
    await startConversation(page);
    await send(page, 'Delete the task TASK-006 with the delete_task tool.');
    const log = page.getByRole('log', { name: 'Conversation' });
    const card = log.getByRole('article', { name: /Tool call delete_task/ });
    await expect(card.getByRole('button', { name: 'Reject' })).toBeVisible({ timeout: LLM_TIMEOUT });
    await card.getByRole('button', { name: 'Reject' }).click();
    await expect(card.getByText('Rejected')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible({ timeout: LLM_TIMEOUT });

    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.getByRole('tabpanel', { name: 'Timeline' }).getByText('Rejected delete_task')).toBeVisible();
  });

  test('stops a running assistant and offers a retry', async ({ authedPage: page }) => {
    await startConversation(page);
    await send(page, 'Write a long story about MCP servers.');
    await page.getByRole('button', { name: 'Stop the assistant' }).click();
    const log = page.getByRole('log', { name: 'Conversation' });
    await expect(log.getByText('Stopped by you')).toBeVisible({ timeout: 60_000 });
    await expect(log.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});
