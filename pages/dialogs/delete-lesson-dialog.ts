import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';

// "Delete lesson" confirmation dialog, opened from the Lesson settings drawer (inside the editor iframe)
export class DeleteLessonDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.page = page;
    const editor = page.getByTestId('canvas-course-iframe').contentFrame();
    this.dialog = editor.getByRole('dialog', { name: 'Delete lesson' });
    this.confirmButton = this.dialog.getByTestId('confirm-delete-lesson-button');
  }

  // Can't be undone. The dialog closes once the lesson is deleted.
  // App bug: the curriculum still lists the lesson until the page is reloaded.
  async confirm(): Promise<void> {
    await step('Confirming the lesson deletion', async () => {
      await this.confirmButton.click();
      await this.dialog.waitFor({ state: 'hidden' });
    });
  }
}
