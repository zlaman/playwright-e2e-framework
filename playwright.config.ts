import { defineConfig } from '@playwright/test';
import { env } from './config/env';
import { authFile } from './tests/global-setup';

export default defineConfig({
  testDir: './tests',
  // Log in once before all tests, log out after them (outside any test, so never recorded)
  globalSetup: './tests/global-setup.ts',
  globalTeardown: './tests/global-teardown.ts',
  fullyParallel: true,
  // Per test (Playwright's default is 30 s, too short for the long journeys)
  timeout: 60_000,
  // In CI: a leftover test.only fails the run, and so does a test that passes only on retry
  forbidOnly: env.isCI,
  failOnFlakyTests: env.isCI,
  retries: env.isCI ? 1 : 0,
  workers: env.workers,
  reporter: env.isCI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list'], ['html']],
  use: {
    baseURL: env.baseUrl,
    // Every test starts logged in, with the session saved by the global setup
    storageState: authFile,
    // getByTestId() finds the app's own test ids (data-qa="...")
    testIdAttribute: 'data-qa',
    // The full Chrome for Testing, also when headless, so headless and headed runs behave the same
    channel: 'chromium',
    headless: env.isCI ? true : env.headless,
    // Full HD, the same locally and in CI, so layouts (and screenshots) don't depend on the machine
    viewport: { width: 1920, height: 1080 },
    // Maximum times, not pauses: a step continues as soon as it can. Without them, a stuck step uses up the whole test's time.
    // One action, e.g. a click: waits until the button is visible and enabled
    actionTimeout: 15_000,
    // Opening or reloading a page. The page objects wait only for the HTML (domcontentloaded), not for slow analytics scripts.
    navigationTimeout: 30_000,
    trace: env.isCI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Videos are scaled down to 800x450 by default; full HD keeps the text readable (kept only for failed tests)
    video: { mode: 'retain-on-failure', size: { width: 1920, height: 1080 } },
  },
});
