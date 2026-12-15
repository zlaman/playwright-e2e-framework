import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';
import { CourseSettingsDialog } from './dialogs/course-settings-dialog';

// Course editor: /manage/courses/<id>/...
export class CourseEditorPage {
  readonly page: Page;
  readonly courseSettingsButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.courseSettingsButton = page.getByTestId('canvas-course-settings-button');
  }

  async openCourseSettings(): Promise<CourseSettingsDialog> {
    await step(`Clicking 'Course settings' button`, async () => {
      await this.courseSettingsButton.click();
    });
    return new CourseSettingsDialog(this.page);
  }
}
