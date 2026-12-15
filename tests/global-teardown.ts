import { chromium, selectors, type FullConfig } from '@playwright/test';
import { existsSync, rmSync } from 'node:fs';
import { DashboardPage } from '../pages/dashboard-page';
import { authFile } from './global-setup';

// Logs out after all tests, even when some failed. Logout ends every session of the user on the server,
// so cookies left in traces or reports are useless afterwards. Then the saved login file is deleted.
export default async function globalTeardown(config: FullConfig): Promise<void> {
  if (!existsSync(authFile)) {
    return; // The login never happened
  }
  const { baseURL, channel, headless, testIdAttribute, viewport } = config.projects[0].use;
  // Outside tests the config's testIdAttribute isn't applied, so set it here (data-qa)
  if (testIdAttribute) {
    selectors.setTestIdAttribute(testIdAttribute);
  }
  const browser = await chromium.launch({ channel, headless });
  try {
    const page = await browser.newPage({ baseURL, viewport, storageState: authFile });
    // No test timeout applies here, so limit every wait
    page.setDefaultTimeout(30_000);
    const dashboard = new DashboardPage(page);
    await dashboard.goto();
    await dashboard.logOut();
    await page.waitForURL(/\/users\/sign_in/);
  } finally {
    await browser.close();
    rmSync(authFile);
  }
}
