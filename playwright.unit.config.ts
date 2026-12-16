import { defineConfig } from '@playwright/test';
import { env } from './config/env';

// Unit tests of the project's scripts: fake data, no browser, no login, no site
export default defineConfig({
  testDir: './unit-tests',
  // A folder of its own: each run empties it, and test-results/ holds the traces of the last e2e run
  outputDir: './test-results/unit',
  forbidOnly: env.isCI,
  reporter: 'list',
});
