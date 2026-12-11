import { expect, test } from '@playwright/test';

test.describe('public shell', () => {
  test('home page renders the hero, stats and seeded reports', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: /Spot it\.\s*Snap it\.\s*Fix it\./ }),
    ).toBeVisible();
    await expect(page.getByText('Civic signal · built for Employers Meet 2026')).toBeVisible();
    await expect(page.getByText('Demo mode.')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Deep pothole at the R\.S\. Puram junction/ }),
    ).toBeVisible();
  });

  test('public feed loads all seeded reports and filters by search', async ({ page }) => {
    await page.goto('/feed');
    await expect(page.getByRole('heading', { name: 'Every report, every status change' })).toBeVisible();

    const feedCards = page.getByRole('article');
    await expect(feedCards).toHaveCount(6);

    await page.getByLabel('Search reports').fill('streetlight');
    await expect(feedCards).toHaveCount(1);
    await expect(page.getByText('Streetlight out on Peelamedu main road')).toBeVisible();

    await page.getByLabel('Clear search').click();
    await expect(feedCards).toHaveCount(6);
  });

  test('reviewer console is gated in demo mode', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Reviewer passcode' })).toBeVisible();
    await expect(page.getByTestId('admin-passcode')).toBeVisible();
  });

  test('unknown routes get a helpful 404', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { name: 'This street does not exist' })).toBeVisible();
    await page.getByRole('link', { name: 'Back home' }).click();
    await expect(page).toHaveURL('/');
  });
});
