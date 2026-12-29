import { expect, test } from '@playwright/test';

interface AiSiteDataGame {
  id: string;
  titleUk: string;
  rules?: unknown;
}

interface AiSiteDataResponse {
  schemaVersion: number;
  locale: string;
  games: AiSiteDataGame[];
}

test.describe('Public AI data and profile routes', () => {
  test('/api/ai/site-data exposes all 19 games including cities and codenames', async ({
    request,
  }) => {
    const response = await request.get('/api/ai/site-data');
    expect(response.status()).toBe(200);

    const data = (await response.json()) as AiSiteDataResponse;
    expect(data.locale).toBe('uk');
    expect(data.schemaVersion).toBe(1);
    expect(data.games.length).toBeGreaterThanOrEqual(19);

    const ids = new Set(data.games.map((game) => game.id));
    expect(ids.has('cities')).toBe(true);
    expect(ids.has('codenames')).toBe(true);

    const cities = data.games.find((game) => game.id === 'cities');
    const codenames = data.games.find((game) => game.id === 'codenames');
    expect(cities?.titleUk).toBe('Міста');
    expect(codenames?.titleUk).toBe('Кодові імена');
    expect(cities?.rules).toBeTruthy();
    expect(codenames?.rules).toBeTruthy();
  });

  test('/llms.txt links to site-data endpoint', async ({ request }) => {
    const response = await request.get('/llms.txt');
    expect(response.status()).toBe(200);

    const text = await response.text();
    expect(text).toContain('PIXEL TABLE SPACE');
    expect(text).toContain('/api/ai/site-data');
  });

  test('/u/<unknown-handle> renders gracefully without server error', async ({ page }) => {
    const response = await page.goto('/u/nonexistent-handle-e2e-check');
    expect(response).not.toBeNull();
    expect(response?.status() ?? 500).toBeLessThan(500);
    await expect(page.locator('body')).toBeVisible();
  });
});
