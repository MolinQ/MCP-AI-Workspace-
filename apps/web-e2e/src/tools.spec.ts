import type { Page } from '@playwright/test';
import { addDemoServer, expect, openSidebarTab, test } from './support/fixtures';

async function openTool(page: Page, name: string) {
  await page.goto('/');
  await openSidebarTab(page, 'Tools');
  await page.getByRole('searchbox', { name: 'Search tools and resources' }).fill(name);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  const inspector = page.getByRole('tabpanel', { name: 'Inspector' });
  await expect(inspector.getByRole('heading', { name })).toBeVisible();
  return inspector;
}

test.describe('tool explorer and manual execution', () => {
  test.beforeEach(async ({ session }) => {
    await addDemoServer(session.api);
  });

  test('searches tools and groups them by server', async ({ authedPage: page }) => {
    await page.goto('/');
    await openSidebarTab(page, 'Tools');
    const group = page.getByRole('list', { name: 'Demo Tools tools' });
    await expect(group.getByRole('button')).toHaveCount(9 + 8);
    await page.getByRole('searchbox', { name: 'Search tools and resources' }).fill('task');
    await expect(group.getByRole('button', { name: /list_tasks/ })).toBeVisible();
    await expect(group.getByRole('button', { name: /get_weather/ })).toBeHidden();
    await page.getByRole('searchbox', { name: 'Search tools and resources' }).fill('zzz-nothing');
    await expect(page.getByRole('heading', { name: 'Nothing matches your search' })).toBeVisible();
  });

  test('generates a form from the schema, validates it and runs the tool', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'calculate');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    await expect(inspector.getByText('Required', { exact: true })).toBeVisible();

    await inspector.getByLabel(/Expression/).fill('(2 + 3) * 4');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    const run = inspector.getByRole('article', { name: 'Tool call calculate' }).first();
    await expect(run.getByText('Succeeded')).toBeVisible();
    await expect(run.getByText('20', { exact: true })).toBeVisible();
  });

  test('accepts raw JSON arguments', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'calculate');
    await inspector.getByRole('button', { name: 'JSON' }).click();
    await inspector.getByLabel('Arguments JSON').fill('{"expression":"6*7"}');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    await expect(inspector.getByText('42', { exact: true })).toBeVisible();
  });

  test('renders tabular results with sorting and copy/download actions', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'list_tasks');
    await inspector.getByLabel(/Priority/).selectOption({ label: 'high' });
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    const table = inspector.getByRole('table');
    await expect(table.getByRole('columnheader', { name: 'title' })).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(4);
    await table.getByRole('button', { name: 'title' }).click();
    await expect(table.getByRole('columnheader', { name: 'title' })).toHaveAttribute('aria-sort', 'ascending');

    const download = page.waitForEvent('download');
    await inspector.getByRole('button', { name: 'Download' }).first().click();
    expect((await download).suggestedFilename()).toMatch(/list_tasks-result.*\.json$/);
  });

  test('renders markdown results', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'generate_report');
    await inspector.getByLabel(/Topic/).fill('Testing');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    await expect(inspector.getByRole('heading', { name: 'Report: Testing' })).toBeVisible();
    await expect(inspector.locator('pre code')).toContainText('client.callTool');
  });

  test('shows progress, cancels and retries long-running tools', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'slow_operation');
    await inspector.getByLabel(/Seconds/).fill('30');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    const card = inspector.getByRole('article', { name: 'Tool call slow_operation' }).first();
    await expect(card.getByText('Running')).toBeVisible();
    await expect(card.getByRole('progressbar')).toBeVisible();
    await expect(card.getByText(/Step \d+ of 30/)).toBeVisible();

    await card.getByRole('button', { name: 'Cancel execution' }).click();
    await expect(card.getByText('Cancelled', { exact: true })).toBeVisible();

    await card.getByRole('button', { name: 'Retry execution' }).click();
    const retried = inspector.getByRole('article', { name: 'Tool call slow_operation' }).first();
    await expect(retried.getByText('attempt 2')).toBeVisible();
    await expect(retried.getByText('Running')).toBeVisible();
    await retried.getByRole('button', { name: 'Cancel execution' }).click();
  });

  test('shows tool failures and retries them', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'flaky_operation');
    await inspector.getByLabel(/Failure Rate/).fill('1');
    await inspector.getByRole('button', { name: 'Run tool' }).click();
    const card = inspector.getByRole('article', { name: 'Tool call flaky_operation' }).first();
    await expect(card.getByText('Failed', { exact: true })).toBeVisible();
    await expect(card.getByText(/simulated failure/)).toBeVisible();
    await card.getByRole('button', { name: 'Retry execution' }).click();
    await expect(
      inspector.getByRole('article', { name: 'Tool call flaky_operation' }).first().getByText('attempt 2'),
    ).toBeVisible();
  });

  test('configures tool permissions', async ({ authedPage: page }) => {
    const inspector = await openTool(page, 'get_weather');
    await inspector.getByLabel('AI permission').selectOption('trusted');
    const item = page.getByRole('button', { name: /^get_weather/ });
    await expect(item.getByText('Trusted')).toBeVisible();
    await page.getByLabel('Filter by permission').selectOption('trusted');
    await expect(page.getByRole('list', { name: 'Demo Tools tools' }).getByRole('button')).toHaveCount(1);
  });

  test('reads resources', async ({ authedPage: page }) => {
    await page.goto('/');
    await openSidebarTab(page, 'Tools');
    await page.getByRole('button', { name: /Server guide/ }).click();
    const inspector = page.getByRole('tabpanel', { name: 'Inspector' });
    await expect(inspector.getByRole('heading', { name: 'Demo MCP server' })).toBeVisible();
    await expect(inspector.getByRole('table')).toBeVisible();
  });
});
