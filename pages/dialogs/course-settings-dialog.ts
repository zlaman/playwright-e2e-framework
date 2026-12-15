import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';
import { DeleteCourseDialog } from './delete-course-dialog';

// "Settings" dialog, opened from the course editor's "Course settings" button
export class CourseSettingsDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly courseNameInput: Locator;
  readonly courseUrlInput: Locator;
  readonly saveButton: Locator;
  readonly statusMessage: Locator;
  readonly closeButton: Locator;
  readonly deleteCourseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByTestId('course-settings-modal');
    this.courseNameInput = this.dialog.getByTestId('course-name__input');
    // The last part of the public course link: /courses/<this value>
    this.courseUrlInput = this.dialog.getByTestId('course-url__input');
    this.saveButton = this.dialog.getByTestId('course-settings-save-button');
    // "Success: Settings saved." after a save
    this.statusMessage = this.dialog.getByRole('status');
    this.closeButton = this.dialog.getByRole('button', { name: 'Close modal' });
    this.deleteCourseButton = this.dialog.getByTestId('delete-course__button');
  }

  async fillCourseName(name: string): Promise<void> {
    await step(`Filling '${name}' in 'Course Name' field`, async () => {
      await this.courseNameInput.fill(name);
    });
  }

  async courseName(): Promise<string> {
    return step(`Reading 'Course Name' field`, async () => {
      return this.courseNameInput.inputValue();
    });
  }

  async save(): Promise<void> {
    await step(`Clicking 'Save settings' button`, async () => {
      await this.saveButton.click();
    });
  }

  // The public page of the course is /courses/<slug>
  async courseSlug(): Promise<string> {
    return step('Reading the course URL', async () => {
      return this.courseUrlInput.inputValue();
    });
  }

  async close(): Promise<void> {
    await step('Closing the Settings dialog', async () => {
      await this.closeButton.click();
      await this.dialog.waitFor({ state: 'hidden' });
    });
  }

  async clickDeleteCourse(): Promise<DeleteCourseDialog> {
    await step(`Clicking 'Delete course' button`, async () => {
      await this.deleteCourseButton.click();
    });
    return new DeleteCourseDialog(this.page);
  }
}
