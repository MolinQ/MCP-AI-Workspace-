import { expect, openSidebarTab, startConversation, test } from './support/fixtures';

test.describe('workspace and conversations', () => {
  test('creates, renames, searches and deletes conversations', async ({ authedPage: page }) => {
    await startConversation(page);
    const list = page.getByRole('list', { name: 'Conversations' });
    await expect(list.getByRole('link', { name: /New conversation/ })).toBeVisible();

    await list.getByRole('button', { name: 'Rename New conversation' }).click();
    const dialog = page.getByRole('dialog', { name: 'Rename conversation' });
    await dialog.getByLabel('Title').fill('Quarterly planning');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(list.getByRole('link', { name: /Quarterly planning/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Quarterly planning', level: 2 })).toBeVisible();

    await startConversation(page);
    await page.getByRole('searchbox', { name: 'Search conversations' }).fill('quarterly');
    await expect(list.getByRole('link')).toHaveCount(1);
    await page.getByRole('searchbox', { name: 'Search conversations' }).fill('');
    await expect(list.getByRole('link')).toHaveCount(2);

    await list.getByRole('button', { name: 'Delete Quarterly planning' }).click();
    await page.getByRole('dialog', { name: 'Delete conversation?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(list.getByRole('link')).toHaveCount(1);
  });

  test('keeps unsent drafts per conversation', async ({ authedPage: page }) => {
    await startConversation(page);
    const composer = page.getByLabel('Message the assistant');
    await composer.fill('Draft that should survive a reload');
    await page.reload();
    await expect(page.getByLabel('Message the assistant')).toHaveValue('Draft that should survive a reload');
  });

  test('creates separate workspace sessions', async ({ authedPage: page }) => {
    await startConversation(page);
    const firstWorkspaceUrl = page.url().replace(/\/c\/.*$/, '');

    await page.getByRole('button', { name: 'New workspace' }).click();
    const dialog = page.getByRole('dialog', { name: 'New workspace' });
    await dialog.getByLabel('Workspace name').fill('Research');
    await dialog.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page.getByLabel('Active workspace')).toHaveValue(/.+/);
    await expect(page.getByLabel('Active workspace').locator('option:checked')).toHaveText('Research');
    await expect(page.getByRole('heading', { name: 'No conversations yet' })).toBeVisible();

    await page.goto(firstWorkspaceUrl);
    await expect(page.getByRole('list', { name: 'Conversations' }).getByRole('link')).toHaveCount(1);
  });

  test('restores the active conversation and sidebar tab', async ({ authedPage: page }) => {
    await startConversation(page);
    const conversationUrl = page.url();
    await openSidebarTab(page, 'Servers');
    await page.waitForTimeout(1500);

    await page.goto('/');
    await expect(page).toHaveURL(conversationUrl);
    await expect(page.getByRole('tab', { name: /Servers/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('resizes panels with the keyboard and keeps the layout', async ({ authedPage: page }) => {
    await page.goto('/');
    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
    const before = (await sidebar.boundingBox())?.width ?? 0;
    await page.getByRole('separator').first().focus();
    for (let index = 0; index < 5; index += 1) await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeGreaterThan(before + 20);
    const resized = (await sidebar.boundingBox())?.width ?? 0;
    await page.waitForTimeout(1500);
    await page.reload();
    await expect.poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0)).toBeGreaterThan(resized - 5);
  });

  test('switches the color scheme and remembers it', async ({ authedPage: page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /Switch to (dark|light) theme/ });
    const initial = await toggle.textContent();
    await toggle.click();
    await expect(toggle).not.toHaveText(initial ?? '');
    const scheme = await page.locator('meta[name="color-scheme"]').getAttribute('content');
    await page.reload();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', scheme ?? '');
  });
});
