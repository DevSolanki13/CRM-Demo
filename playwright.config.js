import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const port = process.env.PLAYWRIGHT_PORT || '3000';
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 30 * 1000,
  expect: {
    timeout: 5000
  },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } } : {}),
      },
    },
  ],
  webServer: {
    command: 'node backend/server.js',
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, PORT: port },
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120 * 1000,
  },
});
