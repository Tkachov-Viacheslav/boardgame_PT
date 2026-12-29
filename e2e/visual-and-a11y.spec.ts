import { expect, test } from '@playwright/test';

test.describe('Visual layout and accessibility baseline', () => {
  test('home page has valid lang, heading, accessible buttons, and no horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.locator('h1').first()).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow, 'unexpected horizontal overflow').toBe(false);

    const unnamedButtons = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('button')).filter((btn) => {
        const text = (btn.textContent ?? '').trim();
        const aria = (btn.getAttribute('aria-label') ?? '').trim();
        const title = (btn.getAttribute('title') ?? '').trim();
        return !text && !aria && !title;
      }).length;
    });
    expect(unnamedButtons, 'buttons without accessible names').toBe(0);
  });

  test('home page renders clean screenshot buffer for visual checks', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();
    const screenshot = await page.screenshot({ fullPage: false });
    expect(screenshot.byteLength).toBeGreaterThan(10_000);
  });
});
