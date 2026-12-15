import { expect, test } from '@playwright/test';

test.describe('Critical multiplayer room flow', () => {
  test('create room -> second player joins -> play -> resign -> rematch -> reload reconnect', async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      // 1. Host opens portal and creates a Checkers room
      await pageA.goto('/');
      await pageA.getByRole('button', { name: 'Шашки', exact: true }).first().click();
      await pageA.getByRole('button', { name: 'ГРАТИ →' }).click();

      await expect(pageA.locator('#creator-nickname')).toBeVisible();
      await pageA.locator('#creator-nickname').fill('Олена');
      await pageA.getByRole('button', { name: 'Створити та увійти' }).click();

      await pageA.waitForURL(/\/room\/[A-Z0-9]{6}$/);
      const roomUrl = pageA.url();
      await expect(pageA.getByText('Олена')).toBeVisible();

      // 2. Second player opens the room URL and joins
      await pageB.goto(roomUrl);
      await expect(pageB.locator('#join-nickname')).toBeVisible();
      await pageB.locator('#join-nickname').fill('Тарас');
      await pageB.getByRole('button', { name: 'Увійти до кімнати' }).click();

      await expect(pageA.getByText('Тарас')).toBeVisible();
      await expect(pageB.getByText('Олена')).toBeVisible();

      // 3. Host starts the match
      const startBtn = pageA.getByRole('button', { name: 'Почати партію' });
      await expect(startBtn).toBeEnabled();
      await startBtn.click();

      await expect(startBtn).toBeHidden();
      await expect(pageB.getByText('Очікуємо, поки хост кімнати розпочне партію…')).toBeHidden();

      // 4. Host resigns via room menu -> GameResultModal appears on both clients
      await pageA.getByRole('button', { name: 'Меню кімнати' }).click();
      await pageA.getByRole('button', { name: 'Здатися' }).click();
      await pageA.getByRole('button', { name: 'Підтвердити здачу' }).click();

      await expect(pageA.getByText('Переміг Тарас')).toBeVisible();
      await expect(pageB.getByText('Переміг Тарас')).toBeVisible();

      // 5. Host offers rematch -> Guest accepts -> new match begins
      await pageA.getByRole('button', { name: 'Запропонувати реванш' }).click();
      await pageB.getByRole('button', { name: 'Прийняти', exact: true }).click();

      await expect(pageA.getByText('Переміг Тарас')).toBeHidden();
      await expect(pageB.getByText('Переміг Тарас')).toBeHidden();

      // 6. Guest reloads tab and reconnects seamlessly via stored sessionToken
      await pageB.reload();
      await expect(pageB.getByRole('heading', { name: 'Вхід до кімнати' })).toBeHidden();
      await expect(pageB.getByRole('button', { name: 'Меню кімнати' })).toBeVisible();
      await expect(pageB.getByText('Шашки')).toBeVisible();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test('third participant joining an active 2-player match enters as spectator', async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const contextSpec = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const pageSpec = await contextSpec.newPage();

    try {
      await pageA.goto('/');
      await pageA.getByRole('button', { name: 'Шашки', exact: true }).first().click();
      await pageA.getByRole('button', { name: 'ГРАТИ →' }).click();
      await pageA.locator('#creator-nickname').fill('Олена');
      await pageA.getByRole('button', { name: 'Створити та увійти' }).click();
      await pageA.waitForURL(/\/room\/[A-Z0-9]{6}$/);
      const roomUrl = pageA.url();

      await pageB.goto(roomUrl);
      await pageB.locator('#join-nickname').fill('Тарас');
      await pageB.getByRole('button', { name: 'Увійти до кімнати' }).click();

      const startBtn = pageA.getByRole('button', { name: 'Почати партію' });
      await expect(startBtn).toBeEnabled();
      await startBtn.click();
      await expect(startBtn).toBeHidden();

      // Third user joins mid-match -> automatically enters as spectator
      await pageSpec.goto(roomUrl);
      await expect(pageSpec.locator('#join-nickname')).toBeVisible();
      await pageSpec.locator('#join-nickname').fill('Спостерігач');
      await pageSpec.getByRole('button', { name: 'Увійти до кімнати' }).click();

      await expect(pageSpec.getByRole('heading', { name: 'Вхід до кімнати' })).toBeHidden();
      await expect(pageSpec.getByText('Шашки')).toBeVisible();
      await expect(pageSpec.getByRole('button', { name: 'Меню кімнати' })).toBeVisible();
    } finally {
      await contextA.close();
      await contextB.close();
      await contextSpec.close();
    }
  });
});
