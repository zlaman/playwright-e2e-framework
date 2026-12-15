import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';
import { ChooseProductDialog } from './dialogs/choose-product-dialog';

// Admin dashboard: /manage
export class DashboardPage {
  readonly page: Page;
  readonly createButton: Locator;
  readonly accountMenu: Locator;
  readonly logOutLink: Locator;

  constructor(page: Page) {
    this.page = page;
    // No data-qa on this button
    this.createButton = page.getByRole('button', { name: 'Create', exact: true });
    this.accountMenu = page.getByTestId('account-nav-toggle');
    this.logOutLink = page.getByTestId('sign-out__path');
  }

  async goto(): Promise<void> {
    await step('Opening the dashboard', async () => {
      await this.page.goto('/manage', { waitUntil: 'domcontentloaded' });
    });
  }

  async openCreateDialog(): Promise<ChooseProductDialog> {
    await step(`Clicking 'Create' button`, async () => {
      await this.createButton.click();
    });
    return new ChooseProductDialog(this.page);
  }

  async logOut(): Promise<void> {
    await step('Logging out', async () => {
      await this.accountMenu.click();
      await this.logOutLink.click();
    });
  }
}
