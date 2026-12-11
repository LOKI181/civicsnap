import { expect, type Page } from '@playwright/test';

/**
 * A real image is required because the report flow decodes and re-encodes it
 * on a canvas. An SVG keeps the fixture small and avoids binary files.
 */
export const TEST_PHOTO = {
  name: 'civic-issue.svg',
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <rect width="800" height="600" fill="#c9c2b2"/>
      <rect y="280" width="800" height="320" fill="#4b5350"/>
      <ellipse cx="420" cy="430" rx="150" ry="60" fill="#202826"/>
      <rect x="40" y="40" width="200" height="52" rx="8" fill="#f6f3ea" stroke="#12201d" stroke-width="4"/>
      <text x="62" y="76" font-family="Arial" font-size="24" font-weight="700" fill="#12201d">E2E PHOTO</text>
    </svg>`,
    'utf8',
  ),
};

/** Uploads the fixture through the hidden gallery input and waits for step 2. */
export async function uploadReportPhoto(page: Page) {
  await page.getByTestId('report-photo-input').setInputFiles(TEST_PHOTO);
  await expect(page.getByRole('heading', { name: 'Check the details' })).toBeVisible();
  await expect(page.getByText('Offline draft', { exact: true })).toBeVisible();
}
