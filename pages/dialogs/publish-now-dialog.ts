import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';
import { CoursePublishedDialog } from './course-published-dialog';

// "Publish now" dialog, opened from the course editor's "Publish" menu
export class PublishNowDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly publishButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByTestId('product-publish-modal');
    this.publishButton = this.dialog.getByRole('button', { name: 'Publish', exact: true });
  }

  // Makes the course public: anyone with the link can see it and enroll
  async publish(): Promise<CoursePublishedDialog> {
    await step(`Clicking 'Publish' button`, async () => {
      await this.publishButton.click();
    });
    return new CoursePublishedDialog(this.page);
  }
}
