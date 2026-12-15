import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';
import { DeleteCourseDialog } from './delete-course-dialog';

// "Settings" dialog, opened from the course editor's "Course settings" button
export class CourseSettingsDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly deleteCourseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByTestId('course-settings-modal');
    this.deleteCourseButton = this.dialog.getByTestId('delete-course__button');
  }

  async clickDeleteCourse(): Promise<DeleteCourseDialog> {
    await step(`Clicking 'Delete course' button`, async () => {
      await this.deleteCourseButton.click();
    });
    return new DeleteCourseDialog(this.page);
  }
}
