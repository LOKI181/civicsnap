import { expect, test } from '@playwright/test';
import { uploadReportPhoto } from './helpers';

test.describe('report flow', () => {
  test('a citizen can submit a report and land on its public page', async ({ page }) => {
    await page.goto('/report');
    await expect(page.getByRole('heading', { name: 'Spot it. Snap it. Send it.' })).toBeVisible();

    await uploadReportPhoto(page);

    // No GEMINI_API_KEY in e2e: the triage proxy answers 503 and the client
    // must surface an offline draft instead of pretending AI worked.
    await expect(page.getByText('Offline draft', { exact: true })).toBeVisible();
    await expect(page.locator('#summary')).not.toHaveValue('');

    await page.getByRole('button', { name: 'Set the location' }).click();
    await expect(page.getByRole('heading', { name: 'Pin the exact spot' })).toBeVisible();

    await page.getByLabel('Nearby landmark / area').fill('E2E junction, Coimbatore');
    await page.getByRole('button', { name: 'Review report' }).click();
    await expect(page.getByRole('heading', { name: 'Final check' })).toBeVisible();
    await expect(page.getByText('E2E junction, Coimbatore')).toBeVisible();

    await page.getByRole('button', { name: 'Submit civic report' }).click();

    await expect(
      page.getByRole('heading', { name: 'Signal added to the public feed' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Open this report' }).click();

    await expect(page).toHaveURL(/\/issues\//);
    await expect(page.getByText('Reported evidence')).toBeVisible();
    await expect(page.getByText('Complaint draft')).toBeVisible();
    await expect(page.getByRole('button', { name: /Upvote this issue/ })).toBeVisible();
  });

  test('a pothole at the same spot triggers dedupe and an upvote unlocks review', async ({
    page,
  }) => {
    await page.goto('/report');
    await uploadReportPhoto(page);
    await expect(page.getByText('Offline draft', { exact: true })).toBeVisible();

    const categoryGroup = page.getByRole('group', { name: 'Category' });
    await categoryGroup.getByRole('button', { name: /Pothole/ }).click();

    await page.getByRole('button', { name: 'Set the location' }).click();

    await expect(page.getByText('Possible duplicate within 50 m')).toBeVisible();
    await expect(page.getByText('Deep pothole at the R.S. Puram junction')).toBeVisible();

    const reviewButton = page.getByRole('button', { name: 'Review report' });
    await expect(reviewButton).toBeDisabled();

    await page.getByRole('button', { name: /This is the same issue/ }).click();
    await expect(page.getByRole('button', { name: 'Upvote added' })).toBeVisible();
    await expect(reviewButton).toBeEnabled();
  });

  test('an unknown report id shows a recovery state', async ({ page }) => {
    await page.goto('/issues/does-not-exist');
    await expect(page.getByRole('heading', { name: 'Report not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to the public feed' }).click();
    await expect(page).toHaveURL('/feed');
  });
});
