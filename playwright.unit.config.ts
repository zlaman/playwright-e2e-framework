import { defineConfig } from '@playwright/test';

// Unit tests of our own scripts: fake data, no browser, no login, no site
export default defineConfig({
  testDir: './unit-tests',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
});
