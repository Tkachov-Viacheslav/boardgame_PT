import { expect, test, type BrowserContext, type Page } from '@playwright/test';

async function joinTournament(
  page: Page,
  url: string,
  nickname: string,
  asSpectator = false,
): Promise<void> {
  await page.goto(url);
  await expect(page.locator('#join-tournament-nickname')).toBeVisible();
  await page.locator('#join-tournament-nickname').fill(nickname);
  if (asSpectator) {
    await page.getByRole('button', { name: 'Глядач', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Увійти в турнір' }).click();
}

test.describe('Tournament lifecycle & spectator table switching', () => {
  test('4 players + spectator: create -> join -> start -> switch active tables -> finish with champion', async ({
    browser,
  }) => {
    const contexts: BrowserContext[] = [];
    const pages: Page[] = [];

    for (let i = 0; i < 5; i += 1) {
      const ctx = await browser.newContext();
      contexts.push(ctx);
      pages.push(await ctx.newPage());
    }

    const [hostPage, p2Page, p3Page, p4Page, specPage] = pages as [
      Page,
      Page,
      Page,
      Page,
      Page,
    ];

    try {
      // 1. Host creates a Tic-Tac-Toe tournament from the portal
      await hostPage.goto('/');
      await hostPage.getByRole('button', { name: 'Провести турнір (сітка 1 на 1)' }).click();
      const modalForm = hostPage.locator('form').filter({
        has: hostPage.locator('#tournament-nickname'),
      });
      await expect(modalForm).toBeVisible();
      await modalForm.getByRole('button', { name: /Хрестики-нулики/ }).click();
      await modalForm.locator('#tournament-nickname').fill('Олена');
      await modalForm.getByRole('button', { name: 'Створити турнір' }).click();

      await hostPage.waitForURL(/\/tournament\/[A-Z0-9]{6}$/);
      const tournamentUrl = hostPage.url();
      await expect(hostPage.getByText('Олена', { exact: true })).toBeVisible();

      // 2. Three players and one spectator join
      await joinTournament(p2Page, tournamentUrl, 'Тарас');
      await joinTournament(p3Page, tournamentUrl, 'Іван');
      await joinTournament(p4Page, tournamentUrl, 'Марія');
      await joinTournament(specPage, tournamentUrl, 'Глядач', true);

      await expect(hostPage.getByText('Марія', { exact: true })).toBeVisible();
      await expect(hostPage.getByText('Глядач', { exact: true })).toBeVisible();

      // 3. Host starts the 4-player bracket (2 simultaneous semifinal tables)
      const startBtn = hostPage.getByRole('button', { name: 'Почати турнір' });
      await expect(startBtn).toBeEnabled();
      await startBtn.click();

      // 4. Spectator opens table 1 and switches to table 2 via quick switcher
      const watchButtons = specPage.getByRole('button', { name: 'Дивитись' });
      await expect(watchButtons).toHaveCount(2);
      await watchButtons.first().click();

      await expect(specPage.getByText('Перегляд')).toBeVisible();
      await expect(specPage.getByLabel('Перемикач активних столів турніру')).toBeVisible();
      await expect(specPage.getByText('1 / 2')).toBeVisible();

      await specPage.getByRole('button', { name: 'Наступний стіл' }).click();
      await expect(specPage.getByText('2 / 2')).toBeVisible();

      await specPage.getByRole('button', { name: 'До сітки' }).click();
      await expect(watchButtons).toHaveCount(2);

      // 5. Complete both semifinals and the final by resigning one side per active match
      const playerPages = [hostPage, p2Page, p3Page, p4Page];

      // Finish until tournament finishes (3 matches total: 2 semis + 1 final)
      for (let step = 0; step < 3; step += 1) {
        if (step === 2) {
          const startFinalBtn = hostPage.getByRole('button', { name: /Запустити: Фінал/ });
          await expect(startFinalBtn).toBeVisible({ timeout: 15_000 });
          await startFinalBtn.click();
        }
        let resignedPage: Page | null = null;
        await expect
          .poll(async () => {
            for (const page of playerPages) {
              const resignBtn = page.getByRole('button', { name: 'Здатися' });
              if (await resignBtn.isVisible().catch(() => false)) {
                resignedPage = page;
                return true;
              }
            }
            return false;
          })
          .toBe(true);

        const targetPage = resignedPage as unknown as Page;
        const resignBtn = targetPage.getByRole('button', { name: 'Здатися' }).first();
        await resignBtn.click();
        await targetPage.getByRole('dialog').getByRole('button', { name: 'Здатися' }).click();
        await expect(resignBtn).toBeHidden();
      }

      await expect(specPage.getByText('Турнір завершено')).toBeVisible({ timeout: 15_000 });
      await expect(specPage.getByText(/Чемпіон — /)).toBeVisible();
    } finally {
      await Promise.all(contexts.map((ctx) => ctx.close()));
    }
  });
});
