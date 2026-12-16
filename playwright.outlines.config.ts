import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

// Not a test run: builds course outlines with the app's AI and saves them for the eval in evals/.
// Start it by hand with `npm run outlines:build`. It uses the same login and browser settings as the tests.
export default defineConfig({
  ...baseConfig,
  testDir: './scripts',
  testMatch: 'build-outlines.ts',
  // A folder of its own, and no HTML report: the results of the last e2e run stay
  outputDir: './test-results/outlines',
  reporter: 'list',
  retries: 0,
  timeout: 10 * 60_000,
});
