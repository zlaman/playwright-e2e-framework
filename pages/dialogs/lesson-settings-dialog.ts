import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';
import { DeleteLessonDialog } from './delete-lesson-dialog';

// "Lesson settings" drawer, opened from the open lesson's "Open lesson settings" button (inside the editor iframe)
export class LessonSettingsDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly deleteLessonButton: Locator;

  constructor(page: Page) {
    this.page = page;
    const editor = page.getByTestId('canvas-course-iframe').contentFrame();
    this.dialog = editor.getByRole('dialog', { name: 'Lesson settings' });
    this.deleteLessonButton = this.dialog.getByRole('button', { name: 'Delete lesson' });
  }

  async clickDeleteLesson(): Promise<DeleteLessonDialog> {
    await step(`Clicking 'Delete lesson' button`, async () => {
      await this.deleteLessonButton.click();
    });
    return new DeleteLessonDialog(this.page);
  }
}
