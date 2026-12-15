import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';

// "Choose a product" dialog, opened from the dashboard's "Create" button (no data-qa on its buttons)
export class ChooseProductDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly courseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog', { name: 'Choose a product' });
    this.courseButton = this.dialog.getByRole('button', { name: 'Course', exact: true });
  }

  // With zero courses this opens the AI course creator
  async chooseCourse(): Promise<void> {
    await step(`Clicking 'Course' button`, async () => {
      await this.courseButton.click();
      await this.page.waitForURL(/\/hub\/courses\/outline/, { waitUntil: 'domcontentloaded' });
    });
  }
}
