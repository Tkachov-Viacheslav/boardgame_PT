import { expect, test } from '@playwright/test';

test.describe('New games smoke flows', () => {
  test('Cities: create solo room -> start -> reload reconnect', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Міста', exact: true }).first().click();
    await page.getByRole('button', { name: 'ГРАТИ →' }).click();

    await expect(page.locator('#creator-nickname')).toBeVisible();
    await page.locator('#creator-nickname').fill('Андрій');
    await page.getByRole('button', { name: 'Створити та увійти' }).click();

    await page.waitForURL(/\/room\/[A-Z0-9]{6}$/);
    await expect(page.getByText('Андрій')).toBeVisible();

    const startBtn = page.getByRole('button', { name: 'Почати партію' });
    await expect(startBtn).toBeEnabled();
    await startBtn.click();

    await expect(startBtn).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Міста', exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Вхід до кімнати' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Меню кімнати' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Міста', exact: true })).toBeVisible();
  });

  test('Codenames: 4 players join -> start -> all see active board', async ({ browser }) => {
    const names = ['Капітан 1', 'Оперативник 1', 'Капітан 2', 'Оперативник 2'];
    const contexts = await Promise.all(names.map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((ctx) => ctx.newPage()));

    try {
      const host = pages[0];
      await host.goto('/');
      await host.getByRole('button', { name: 'Кодові імена', exact: true }).first().click();
      await host.getByRole('button', { name: 'ГРАТИ →' }).click();

      await expect(host.locator('#creator-nickname')).toBeVisible();
      await host.locator('#creator-nickname').fill(names[0]);
      await host.getByRole('button', { name: 'Створити та увійти' }).click();
      await host.waitForURL(/\/room\/[A-Z0-9]{6}$/);
      const roomUrl = host.url();

      for (let i = 1; i < pages.length; i += 1) {
        const guest = pages[i];
        await guest.goto(roomUrl);
        await expect(guest.locator('#join-nickname')).toBeVisible();
        await guest.locator('#join-nickname').fill(names[i]);
        await guest.getByRole('button', { name: 'Увійти до кімнати' }).click();
        await expect(guest.getByRole('heading', { name: 'Вхід до кімнати' })).toBeHidden();
      }

      const startBtn = host.getByRole('button', { name: 'Почати партію' });
      await expect(startBtn).toBeEnabled();
      await startBtn.click();

      await expect(startBtn).toBeHidden();
      for (const page of pages) {
        await expect(page.getByText('Кодові імена')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Меню кімнати' })).toBeVisible();
      }
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
    }
  });
});
