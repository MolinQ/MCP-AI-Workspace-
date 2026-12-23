import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';
const channel = process.env['E2E_BROWSER_CHANNEL'] ?? 'msedge';

export default defineConfig({
  testDir: './src',
  outputDir: './test-output/results',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: './test-output/report', open: 'never' }]],
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    channel,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'ui',
      testIgnore: /agent\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'llm',
      testMatch: /agent\.spec\.ts/,
      fullyParallel: false,
      timeout: 12 * 60_000,
      use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } },
    },
  ],
});
