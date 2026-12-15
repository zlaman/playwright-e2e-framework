import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';

// "Your course is published" dialog, shown after publishing
export class CoursePublishedDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByTestId('post-publish-modal');
    this.closeButton = this.dialog.getByRole('button', { name: 'Close modal' });
  }

  async close(): Promise<void> {
    await step(`Closing the 'Your course is published' dialog`, async () => {
      await this.closeButton.click();
      await this.dialog.waitFor({ state: 'hidden' });
    });
  }
}
