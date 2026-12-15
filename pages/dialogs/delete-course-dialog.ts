import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';

// "Delete course" confirmation dialog, opened from the Settings dialog
export class DeleteCourseDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // The dialog itself has no data-qa, only its buttons
    this.dialog = page.getByRole('dialog', { name: 'Delete course' });
    this.confirmButton = this.dialog.getByTestId('confirm-delete__button');
  }

  // Deleting can't be undone. The app then returns to the course list.
  async confirm(): Promise<void> {
    await step('Confirming the course deletion', async () => {
      await this.confirmButton.click();
      await this.page.waitForURL(/\/manage\/courses\/?$/, { waitUntil: 'domcontentloaded' });
    });
  }
}
