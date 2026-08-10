import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './artifacts/test-results',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:43173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'portrait-chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel:
          process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === '1'
            ? 'chrome'
            : process.env.PLAYWRIGHT_USE_SYSTEM_EDGE === '1'
              ? 'msedge'
              : undefined,
        viewport: { width: 540, height: 960 },
        deviceScaleFactor: 1,
      },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 43173',
    url: 'http://127.0.0.1:43173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
