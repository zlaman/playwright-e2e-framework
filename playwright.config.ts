import { defineConfig } from '@playwright/test';
import { env } from './config/env';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  // In CI: a leftover test.only fails the run, and so does a test that passes only on retry
  forbidOnly: env.isCI,
  failOnFlakyTests: env.isCI,
  retries: env.isCI ? 1 : 0,
  workers: env.workers,
  reporter: env.isCI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list'], ['html']],
  use: {
    baseURL: env.baseUrl,
    // Full Chromium, also when headless, so headless and headed runs behave the same
    channel: 'chromium',
    headless: env.isCI ? true : env.headless,
    trace: env.isCI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
});
