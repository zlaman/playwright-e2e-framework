import { chromium, expect, selectors, type FullConfig } from '@playwright/test';
import { env } from '../config/env';
import { LoginPage } from '../pages/login-page';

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
  try {
    const page = await browser.newPage({ baseURL, viewport });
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
    // When a fill fails, Playwright's error repeats the typed value ("Call log: - fill("<value>")").
    // The terminal and CI log are public, so hide the email and password before the error is printed.
    // No `cause`: the original error would be printed too, with the secret in it
    // eslint-disable-next-line preserve-caught-error
    throw new Error(hideSecrets(String(error)));
  } finally {
    await browser.close();
  }
}

function hideSecrets(text: string): string {
  return text.replaceAll(env.userPassword, '***').replaceAll(env.userEmail, '***');
}
