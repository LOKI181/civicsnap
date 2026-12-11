import { expect, test, type Page } from '@playwright/test';
import { TEST_PHOTO } from './helpers';

test.describe('issue detail', () => {
  test('upvotes are recorded once per citizen', async ({ page }) => {
    await page.goto('/issues/demo-pothole-rs-puram');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Deep pothole');

    const upvoteButton = page.getByRole('button', { name: /Upvote this issue/ });
    await expect(upvoteButton).toContainText('14');
    await upvoteButton.click();

    await expect(page.getByRole('button', { name: 'Upvote recorded' })).toBeDisabled();
    await expect(page.getByText('15 upvotes')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Upvote recorded' })).toBeDisabled();
  });

  test('a resolved issue shows before/after evidence and status history', async ({ page }) => {
    await page.goto('/issues/demo-streetlight-peelamedu');

    await expect(page.getByText('Resolution verified with after photo.')).toBeVisible();
    await expect(page.getByAltText(/Before/i).first()).toBeVisible();
    await expect(page.getByAltText(/After/i).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Status history' })).toBeVisible();
  });

  test('citizens can flag spam once', async ({ page }) => {
    await page.goto('/issues/demo-bench-voc-park');

    await page.getByRole('button', { name: 'Report spam' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.getByRole('button', { name: 'Submit flag' }).click();

    await expect(page.getByRole('button', { name: 'Flagged' })).toBeDisabled();
    await expect(page.getByText('1 spam flag')).toBeVisible();
  });
});

test.describe('reviewer console', () => {
  test('passcode gate rejects a wrong code and accepts the demo code', async ({ page }) => {
    await page.goto('/admin');

    await page.getByTestId('admin-passcode').fill('incorrect-code');
    await page.getByTestId('admin-unlock').click();
    await expect(page.getByRole('alert')).toContainText('not correct');

    await page.getByTestId('admin-passcode').fill('civic-demo');
    await page.getByTestId('admin-unlock').click();

    await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();
    await expect(page.getByTestId('admin-issue-option')).toHaveCount(6);
  });

  test('reviewer moves a report to In Progress and resolves it with evidence', async ({ page }) => {
    await page.goto('/admin');
    await page.getByTestId('admin-passcode').fill('civic-demo');
    await page.getByTestId('admin-unlock').click();
    await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();

    // The queue is sorted by status then severity: the drainage report is first.
    await page.getByTestId('admin-issue-option').first().click();
    await expect(page.getByRole('heading', { name: /Blocked storm drain/ })).toBeVisible();

    await page.getByTestId('admin-status').selectOption('In Progress');
    await page.getByTestId('admin-note').fill('Ward engineer notified with photo evidence.');
    await page.getByTestId('admin-submit').click();

    await expect(page.getByText('Status updated')).toBeVisible();
    await expect(page.getByText('The report is now In Progress.')).toBeVisible();

    // Resolving without new evidence must stay blocked.
    await page.getByTestId('admin-status').selectOption('Resolved');
    await expect(page.getByTestId('admin-submit')).toBeDisabled();
    await expect(page.getByText('Resolution cannot be saved without an after photo')).toBeVisible();

    await page.getByTestId('admin-after-input').setInputFiles(TEST_PHOTO);
    await expect(page.getByText('New after photo ready')).toBeVisible();
    await expect(page.getByTestId('admin-submit')).toBeEnabled();
    await page.getByTestId('admin-submit').click();

    await expect(page.getByText('The after photo is now public evidence.')).toBeVisible();
    await expect(page.getByText('Evidence already attached')).toBeVisible();
  });

  test('demo reset restores the six seed reports', async ({ page }) => {
    await page.goto('/report');
    await uploadTestReport(page);
    await expect(page.getByRole('heading', { name: 'Final check' })).toBeVisible();
    await page.getByRole('button', { name: 'Submit civic report' }).click();
    await expect(
      page.getByRole('heading', { name: 'Signal added to the public feed' }),
    ).toBeVisible();

    await page.goto('/admin');
    await page.getByTestId('admin-passcode').fill('civic-demo');
    await page.getByTestId('admin-unlock').click();
    await expect(page.getByTestId('admin-issue-option')).toHaveCount(7);

    await page.getByTestId('admin-reset').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Reset everything' }).click();

    await expect(page.getByTestId('admin-issue-option')).toHaveCount(6);
  });
});

async function uploadTestReport(page: Page) {
  await page.getByTestId('report-photo-input').setInputFiles(TEST_PHOTO);
  await expect(page.getByText('Offline draft', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Set the location' }).click();
  await page.getByRole('button', { name: 'Review report' }).click();
}
