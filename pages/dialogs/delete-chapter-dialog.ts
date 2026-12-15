import type { Locator, Page } from '@playwright/test';
import { step } from '../../utils/step';

// "Delete chapter" confirmation dialog, opened from a chapter's "…" menu (inside the editor iframe)
export class DeleteChapterDialog {
  readonly page: Page;
  readonly dialog: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.page = page;
    const editor = page.getByTestId('canvas-course-iframe').contentFrame();
    this.dialog = editor.getByRole('dialog', { name: 'Delete chapter' });
    this.confirmButton = this.dialog.getByTestId('confirm-delete-chapter-button');
  }

  // Can't be undone. Also deletes the chapter's lessons.
  async confirm(): Promise<void> {
    await step('Confirming the chapter deletion', async () => {
      await this.confirmButton.click();
      await this.dialog.waitFor({ state: 'hidden' });
    });
  }
}
