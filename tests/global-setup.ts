import { chromium, expect, selectors, type FullConfig } from '@playwright/test';
import { env } from '../config/env';
import { LoginPage } from '../pages/login-page';
import { hideSecrets } from '../utils/hide-secrets';

// The saved login (cookies). Git- and docker-ignored: never commit or publish it.
export const authFile = 'playwright/.auth/user.json';

// Logs in once before all tests and saves the session for them to reuse.
// Runs outside any test on purpose: nothing here is traced, filmed or shown in the report.
// (Inside a test, the report would list each step with its value, e.g. `Fill "<password>"`.)
export default async function globalSetup(config: FullConfig): Promise<void> {
  const { baseURL, channel, headless, testIdAttribute, viewport } = config.projects[0].use;
  // Outside tests the config's testIdAttribute isn't applied, so set it here (data-qa)
  if (testIdAttribute) {
    selectors.setTestIdAttribute(testIdAttribute);
  }
  const browser = await chromium.launch({ channel, headless });
  const page = await browser.newPage({ baseURL, viewport });
  try {
    // No test timeout applies here, so limit every wait
    page.setDefaultTimeout(30_000);
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.signIn(env.userEmail, env.userPassword);
    await expect(page, 'Login failed: wrong credentials, or a reCAPTCHA challenge?').toHaveURL(/\/manage/, {
      timeout: 30_000,
    });
    await page.context().storageState({ path: authFile });
  } catch (error) {
    // Nothing is recorded here, so say which page the login stopped on, e.g. a bot check instead of the sign-in form.
    // Only the path: the rest of the address can hold tokens.
    const title = await page.title().catch(() => 'unknown');
    const stoppedAt = `Login stopped at ${new URL(page.url()).pathname}, page title: "${title}"`;
    // When a fill fails, Playwright's error repeats the typed value ("Call log: - fill("<value>")").
    // The terminal and CI log are public, so hide the email and password before the error is printed.
    // No `cause`: the original error would be printed too, with the secret in it
    // eslint-disable-next-line preserve-caught-error
    throw new Error(hideSecrets(`${stoppedAt}\n${String(error)}`));
  } finally {
    await browser.close();
  }
}
