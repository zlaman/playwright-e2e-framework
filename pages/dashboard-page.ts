import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Admin dashboard: /manage
export class DashboardPage {
  readonly page: Page;
  readonly accountMenu: Locator;
  readonly logOutLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.accountMenu = page.getByTestId('account-nav-toggle');
    this.logOutLink = page.getByTestId('sign-out__path');
  }

  async goto(): Promise<void> {
    await step('Opening the dashboard', async () => {
      await this.page.goto('/manage');
    });
  }

  async logOut(): Promise<void> {
    await step('Logging out', async () => {
      await this.accountMenu.click();
      await this.logOutLink.click();
    });
  }
}
