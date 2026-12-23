import { DEMO_MCP_URL, addDemoServer, expect, openSidebarTab, test } from './support/fixtures';

test.describe('MCP server management', () => {
  test('adds a server through the form and shows its capabilities', async ({ authedPage: page }) => {
    await page.goto('/');
    await openSidebarTab(page, 'Servers');
    await expect(page.getByRole('heading', { name: 'No servers yet' })).toBeVisible();

    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add MCP server' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Add server' }).click();
    await expect(dialog.getByText('Name must be at least 2 characters')).toBeVisible();

    await dialog.getByLabel('Name', { exact: true }).fill('Demo Tools');
    await dialog.getByLabel('URL').fill(DEMO_MCP_URL);
    await dialog.getByRole('button', { name: 'Add server' }).click();
    await expect(dialog).toBeHidden();

    const card = page.getByRole('article', { name: 'Demo Tools' });
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();
    await expect(card.getByText('9 tools')).toBeVisible();
    await expect(card.getByText('resources')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Servers/ })).toContainText('1/1');
  });

  test('shows connection errors, reconnects and removes broken servers', async ({ authedPage: page }) => {
    await page.goto('/');
    await openSidebarTab(page, 'Servers');
    await page.getByRole('button', { name: 'Add server' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add MCP server' });
    await dialog.getByLabel('Name', { exact: true }).fill('Broken');
    await dialog.getByLabel('URL').fill('http://localhost:5999/mcp');
    await dialog.getByRole('button', { name: 'Add server' }).click();

    const card = page.getByRole('article', { name: 'Broken' });
    await expect(card.getByText('Error', { exact: true })).toBeVisible({ timeout: 40_000 });
    await expect(card.getByText(/unreachable/i).first()).toBeVisible();

    await card.getByRole('button', { name: 'Reconnect' }).click();
    await expect(card.getByText('Error', { exact: true })).toBeVisible({ timeout: 40_000 });

    await card.getByRole('button', { name: 'Remove Broken' }).click();
    const confirm = page.getByRole('dialog', { name: 'Remove Broken?' });
    await confirm.getByRole('button', { name: 'Remove' }).click();
    await expect(card).toBeHidden();
  });

  test('rejects stdio commands outside the allowlist', async ({ authedPage: page }) => {
    await page.goto('/');
    await openSidebarTab(page, 'Servers');
    await page.getByRole('button', { name: 'Add server' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add MCP server' });
    await dialog.getByLabel('Name', { exact: true }).fill('Dangerous');
    await dialog.getByLabel('Transport').selectOption('stdio');
    await dialog.getByLabel('Command').fill('rm');
    await dialog.getByRole('button', { name: 'Add server' }).click();
    await expect(dialog.getByText('This command is not in the allowlist')).toBeVisible();
  });

  test('disconnects and connects a server', async ({ authedPage: page, session }) => {
    await addDemoServer(session.api);
    await page.goto('/');
    await openSidebarTab(page, 'Servers');
    const card = page.getByRole('article', { name: 'Demo Tools' });
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();

    await card.getByRole('button', { name: 'Disconnect' }).click();
    await expect(card.getByText('Disconnected', { exact: true })).toBeVisible();
    await openSidebarTab(page, 'Tools');
    await expect(page.getByRole('heading', { name: 'No tools available' })).toBeVisible();

    await openSidebarTab(page, 'Servers');
    await card.getByRole('button', { name: 'Connect' }).click();
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();
  });

  test('edits a server configuration', async ({ authedPage: page, session }) => {
    await addDemoServer(session.api);
    await page.goto('/');
    await openSidebarTab(page, 'Servers');
    await page.getByRole('button', { name: 'Edit Demo Tools' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Demo Tools' });
    await dialog.getByLabel('Name', { exact: true }).fill('Renamed Tools');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    const card = page.getByRole('article', { name: 'Renamed Tools' });
    await expect(card.getByText('Connected', { exact: true })).toBeVisible();
  });
});
