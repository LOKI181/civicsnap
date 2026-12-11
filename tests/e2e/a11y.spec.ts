import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa'];

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(
    blocking,
    blocking
      .map(
        (violation) =>
          `${violation.id} (${violation.impact}): ${violation.help}\n${violation.nodes
            .slice(0, 3)
            .map((node) => `  ${node.target.join(' ')}`)
            .join('\n')}`,
      )
      .join('\n\n'),
  ).toEqual([]);
}

test.describe('accessibility', () => {
  test('home page has no serious axe violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('report flow entry has no serious axe violations', async ({ page }) => {
    await page.goto('/report');
    await expect(page.getByRole('heading', { name: 'Spot it. Snap it. Send it.' })).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('public feed has no serious axe violations', async ({ page }) => {
    await page.goto('/feed');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page);
  });
});
