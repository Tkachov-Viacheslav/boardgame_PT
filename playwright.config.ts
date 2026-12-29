import { defineConfig, devices } from '@playwright/test';

const serverPort = process.env.E2E_SERVER_PORT ?? '8080';
const serverUrl = `http://127.0.0.1:${serverPort}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      testMatch: /visual-and-a11y\.spec\.ts/,
    },
  ],
  webServer: [
    {
      command: 'corepack pnpm --filter @boardgame/server dev',
      url: `${serverUrl}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
        PORT: serverPort,
        HOST: '127.0.0.1',
      },
    },
    {
      command: 'corepack pnpm --filter @boardgame/web dev',
      url: 'http://127.0.0.1:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
        NEXT_PUBLIC_SERVER_URL: serverUrl,
      },
    },
  ],
});
