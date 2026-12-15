import type { FrameLocator, Locator, Page } from '@playwright/test';
import { step } from '../utils/step';
import type { Chapter } from '../types/chapter';
import { CourseSettingsDialog } from './dialogs/course-settings-dialog';
import { DeleteChapterDialog } from './dialogs/delete-chapter-dialog';
import { LessonSettingsDialog } from './dialogs/lesson-settings-dialog';
import { PublishNowDialog } from './dialogs/publish-now-dialog';

// Course editor: /manage/courses/<id>/chapters/<id>/contents/<id>
// The top bar is in the page; the curriculum, the lesson and the preview are inside an iframe ("Lesson Editor").
export class CourseEditorPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly statusBadge: Locator;
  readonly lastSavedLabel: Locator;
  readonly courseSettingsButton: Locator;
  readonly previewButton: Locator;
  readonly publishButton: Locator;
  readonly publishChangesButton: Locator;
  readonly publishNowMenuItem: Locator;
  readonly editor: FrameLocator;
  readonly curriculum: Locator;
  readonly reorderHandles: Locator;
  readonly addChapterButton: Locator;
  readonly addLessonButtons: Locator;
  readonly chapterNameInput: Locator;
  readonly renameChapterMenuItem: Locator;
  readonly deleteChapterMenuItem: Locator;
  readonly newLessonInput: Locator;
  readonly lessonTitleInput: Locator;
  readonly lessonSettingsButton: Locator;
  readonly addTextBlockButton: Locator;
  readonly textBlockInput: Locator;
  readonly closePreviewButton: Locator;
  readonly previewContent: Locator;

  constructor(page: Page) {
    this.page = page;
    // "Edit <course name>"
    this.heading = page.getByRole('heading', { level: 1 });
    // "Draft", "Published"
    this.statusBadge = page.getByTestId('product-status-badge');
    // "Last saved less than a minute ago"
    this.lastSavedLabel = page.getByText(/^Last saved/);
    this.courseSettingsButton = page.getByTestId('canvas-course-settings-button');
    this.previewButton = page.getByTestId('preview-button-canvas');
    // "Publish" menu. The app renders it twice, one copy hidden. Once published, it becomes "More options".
    this.publishButton = page.getByTestId('publish-action-menu').filter({ visible: true });
    // Shown once the course is published
    this.publishChangesButton = page.getByTestId('publish-changes-button');
    this.publishNowMenuItem = page.getByRole('menuitem', { name: /^Publish now/ });

    this.editor = page.getByTestId('canvas-course-iframe').contentFrame();
    this.curriculum = this.editor.getByRole('navigation', { name: 'Curriculum' });
    // One per chapter and lesson, in curriculum order: "Reorder chapter: <name>", "Reorder lesson: <name>"
    this.reorderHandles = this.curriculum.getByTestId('course-tree-drag-handle');
    this.addChapterButton = this.editor.getByTestId('add-chapter-button');
    // One per chapter, in order
    this.addLessonButtons = this.editor.getByTestId('add-lesson-button');
    // Appears when adding a chapter and when renaming one
    this.chapterNameInput = this.curriculum.getByRole('textbox', { name: 'New chapter name' });
    this.renameChapterMenuItem = this.editor.getByRole('menuitem', { name: 'Rename chapter' });
    this.deleteChapterMenuItem = this.editor.getByRole('menuitem', { name: 'Delete chapter' });
    this.newLessonInput = this.editor.getByTestId('draft-lesson-row').getByRole('textbox');
    // Appears after clicking the open lesson's title
    this.lessonTitleInput = this.editor.getByTestId('editable-lesson-title-input').getByRole('textbox');
    this.lessonSettingsButton = this.editor.getByTestId('sidebar--settings-drawer-button');
    this.addTextBlockButton = this.editor.getByTestId('add-text-block-button');
    this.textBlockInput = this.editor.getByTestId('paragraph-editable').getByRole('textbox');
    this.closePreviewButton = this.editor.getByRole('button', { name: 'Close preview' });
    this.previewContent = this.editor.getByTestId('preview-page-content');
  }

  // Does an edit and waits until the top bar shows it was saved: "Saving..." → "Last saved ...".
  // Edits show on screen before they are saved, so without this a reload could lose them.
  // "Last saved" alone proves nothing: it is still there from the previous edit. "Saving..." shows for only ~0.3 s,
  // and a locator checks just every 0.5 s after a while, so waitForFunction looks for it on every frame.
  private async editAndWaitForSave(edit: () => Promise<void>): Promise<void> {
    const savingIsShown = () => [...document.querySelectorAll('span')].some((span) => span.textContent === 'Saving...');
    await Promise.all([this.page.waitForFunction(savingIsShown), edit()]);
    await this.lastSavedLabel.waitFor();
  }

  async reload(): Promise<void> {
    await step('Reloading the course editor', async () => {
      // Don't wait for the 'load' event: third-party scripts can delay it. Tests wait for the UI they need.
      await this.page.reload({ waitUntil: 'domcontentloaded' });
    });
  }

  // The curriculum, e.g. [{ name: 'Untitled chapter', lessons: ['Untitled lessons'] }]
  async outline(): Promise<Chapter[]> {
    return step('Reading the curriculum', async () => {
      await this.reorderHandles.first().waitFor();
      const chapters: Chapter[] = [];
      for (const handle of await this.reorderHandles.all()) {
        const label = (await handle.getAttribute('aria-label')) ?? '';
        if (label.startsWith('Reorder chapter: ')) {
          chapters.push({ name: label.replace('Reorder chapter: ', ''), lessons: [] });
        } else if (label.startsWith('Reorder lesson: ')) {
          chapters[chapters.length - 1].lessons.push(label.replace('Reorder lesson: ', ''));
        }
      }
      return chapters;
    });
  }

  async openCourseSettings(): Promise<CourseSettingsDialog> {
    await step(`Clicking 'Course settings' button`, async () => {
      await this.courseSettingsButton.click();
    });
    return new CourseSettingsDialog(this.page);
  }

  async addChapter(name: string): Promise<void> {
    await step(`Adding chapter '${name}'`, async () => {
      await this.addChapterButton.click();
      await this.chapterNameInput.fill(name);
      await this.editAndWaitForSave(() => this.chapterNameInput.press('Enter'));
    });
  }

  // A chapter's "…" button. The app renders it twice; by role, only the visible copy is found.
  chapterActionsButton(name: string): Locator {
    return this.curriculum.getByRole('button', { name: `Chapter actions for ${name}`, exact: true });
  }

  async renameChapter(name: string, newName: string): Promise<void> {
    await step(`Renaming chapter '${name}' to '${newName}'`, async () => {
      await this.chapterActionsButton(name).click();
      await this.renameChapterMenuItem.click();
      await this.chapterNameInput.fill(newName);
      await this.editAndWaitForSave(() => this.chapterNameInput.press('Enter'));
    });
  }

  async openDeleteChapter(name: string): Promise<DeleteChapterDialog> {
    await step(`Clicking 'Delete chapter' in the menu of chapter '${name}'`, async () => {
      await this.chapterActionsButton(name).click();
      await this.deleteChapterMenuItem.click();
    });
    return new DeleteChapterDialog(this.page);
  }

  // chapterNumber counts from 1. Once saved, the editor opens the new lesson by itself; wait for that, because it
  // would close the name field of a next lesson added too soon.
  async addLesson(chapterNumber: number, name: string): Promise<void> {
    await step(`Adding lesson '${name}' to chapter ${chapterNumber}`, async () => {
      await this.addLessonButtons.nth(chapterNumber - 1).click();
      await this.newLessonInput.fill(name);
      await this.newLessonInput.press('Enter');
      await this.editor.getByRole('button', { name: `Edit lesson title: ${name}`, exact: true }).waitFor();
    });
  }

  async openLesson(name: string): Promise<void> {
    await step(`Opening lesson '${name}'`, async () => {
      await this.curriculum.getByRole('link', { name, exact: true }).click();
      await this.editor.getByRole('button', { name: `Edit lesson title: ${name}`, exact: true }).waitFor();
    });
  }

  async renameLesson(name: string, newName: string): Promise<void> {
    await this.openLesson(name);
    await step(`Renaming lesson '${name}' to '${newName}'`, async () => {
      await this.editor.getByRole('button', { name: `Edit lesson title: ${name}`, exact: true }).click();
      await this.lessonTitleInput.fill(newName);
      await this.editAndWaitForSave(() => this.lessonTitleInput.press('Enter'));
      await this.curriculum.getByRole('link', { name: newName, exact: true }).waitFor();
    });
  }

  // Settings of the lesson that is open
  async openLessonSettings(): Promise<LessonSettingsDialog> {
    await step(`Clicking 'Open lesson settings' button`, async () => {
      await this.lessonSettingsButton.click();
    });
    return new LessonSettingsDialog(this.page);
  }

  // With the keyboard, as a screen reader user would: Space picks the lesson up, Arrow Up moves it, Space drops it
  async moveLessonUp(name: string): Promise<void> {
    await step(`Moving lesson '${name}' up with the keyboard`, async () => {
      const handle = this.curriculum.getByRole('button', { name: `Reorder lesson: ${name}`, exact: true });
      const pickedUp = this.curriculum.getByRole('button', {
        name: `Reorder lesson: ${name}`,
        exact: true,
        pressed: true,
      });
      await handle.focus();
      await handle.press('Space');
      await pickedUp.waitFor();
      await handle.press('ArrowUp');
      await this.editAndWaitForSave(() => handle.press('Space'));
    });
  }

  // Adds a Text block to the open lesson and types the text in it. Both are saved on their own, without a button.
  async addTextBlock(text: string): Promise<void> {
    await step(`Adding a Text block with '${text}'`, async () => {
      await this.editAndWaitForSave(() => this.addTextBlockButton.click());
      await this.editAndWaitForSave(() => this.textBlockInput.fill(text));
    });
  }

  async openPublishNow(): Promise<PublishNowDialog> {
    await step(`Clicking 'Publish' → 'Publish now'`, async () => {
      await this.publishButton.click();
      await this.publishNowMenuItem.click();
    });
    return new PublishNowDialog(this.page);
  }

  // Shows the course as a learner sees it, inside the editor, without enrolling
  async openPreview(): Promise<void> {
    await step(`Clicking 'Preview' button`, async () => {
      await this.previewButton.click();
      await this.closePreviewButton.waitFor();
    });
  }

  async closePreview(): Promise<void> {
    await step(`Clicking 'Close preview' button`, async () => {
      await this.closePreviewButton.click();
    });
  }
}
