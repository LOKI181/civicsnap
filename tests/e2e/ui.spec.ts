import { expect, test } from '@playwright/test';

test.describe('theme and navigation', () => {
  test('theme toggle switches palette and persists across reloads', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByTitle('Dark').first().click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByTitle('Light').first().click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('system preference is used until the user chooses a theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('mobile bottom navigation reaches every primary route', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const nav = page.getByRole('navigation', { name: 'Mobile primary' });
    await expect(nav).toBeVisible();

    await nav.getByRole('link', { name: 'Feed' }).click();
    await expect(page).toHaveURL('/feed');

    await nav.getByRole('link', { name: 'Reviewer' }).click();
    await expect(page).toHaveURL('/admin');
  });

  test('offline banner appears and clears with connectivity', async ({ page, context }) => {
    await page.goto('/');
    const banner = page.getByRole('status').filter({ hasText: 'You are offline.' });
    await expect(banner).toHaveCount(0);

    await context.setOffline(true);
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('New reports need a connection.');

    await context.setOffline(false);
    await expect(banner).toHaveCount(0);
  });
});