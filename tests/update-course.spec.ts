import { expect, test } from '../fixtures/test';
import { uniqueName } from '../utils/unique-name';

test.describe('Update a course', () => {
  test('T5 – rename the course', async ({ courseCreatorPage, courseEditorPage, coursesPage }) => {
    const newName = uniqueName('New name');

    await courseCreatorPage.createCourseFromScratch(uniqueName('Old name'));
    const settingsDialog = await courseEditorPage.openCourseSettings();
    await expect(settingsDialog.courseNameInput).not.toHaveValue(''); // The current name has loaded
    await settingsDialog.fillCourseName(newName);
    await settingsDialog.save();
    await expect(settingsDialog.statusMessage).toHaveText('Success: Settings saved.');

    await courseEditorPage.reload();
    await expect(courseEditorPage.heading).toHaveText(`Edit ${newName}`);
    await coursesPage.goto();
    await expect(coursesPage.courseTile(newName)).toBeVisible();
  });

  test('T6 – empty course name is rejected', async ({ courseCreatorPage, courseEditorPage }) => {
    await courseCreatorPage.createCourseFromScratch(uniqueName('Empty name'));
    const settingsDialog = await courseEditorPage.openCourseSettings();
    await expect(settingsDialog.courseNameInput).not.toHaveValue(''); // The current name has loaded
    const oldName = await settingsDialog.courseName();
    await settingsDialog.fillCourseName('');
    await settingsDialog.save();
    await expect(settingsDialog.courseNameInput).toHaveAccessibleDescription(/Please enter a valid course name/);

    await courseEditorPage.reload();
    await expect(courseEditorPage.heading).toHaveText(`Edit ${oldName}`);
  });

  test('T7 – edit chapters and lessons', async ({ courseCreatorPage, courseEditorPage }) => {
    // Starts with "Untitled chapter" and its lesson "Untitled lessons"
    await courseCreatorPage.createCourseFromScratch(uniqueName('Edit curriculum'));

    await courseEditorPage.addChapter('Chapter two');
    await courseEditorPage.addLesson(2, 'Lesson 2.1');
    await courseEditorPage.addLesson(1, 'Lesson 1.2');
    await courseEditorPage.renameLesson('Lesson 1.2', 'Lesson 1.2 renamed');
    await courseEditorPage.renameChapter('Chapter two', 'Chapter two renamed');

    await courseEditorPage.addChapter('Chapter three');
    const deleteChapterDialog = await courseEditorPage.openDeleteChapter('Chapter three');
    await deleteChapterDialog.confirm();

    await courseEditorPage.openLesson('Untitled lessons');
    const lessonSettingsDialog = await courseEditorPage.openLessonSettings();
    const deleteLessonDialog = await lessonSettingsDialog.clickDeleteLesson();
    await deleteLessonDialog.confirm();
    // Works around the bug in T13: the editor stays on the deleted lesson, and a reload there shows an error
    await courseEditorPage.openLesson('Lesson 1.2 renamed');

    await courseEditorPage.reload();
    expect(await courseEditorPage.outline()).toEqual([
      { name: 'Untitled chapter', lessons: ['Lesson 1.2 renamed'] },
      { name: 'Chapter two renamed', lessons: ['Lesson 2.1'] },
    ]);
  });

  test('T8 – reorder lessons with the keyboard', async ({ courseCreatorPage, courseEditorPage }) => {
    const reordered = [{ name: 'Untitled chapter', lessons: ['Second lesson', 'Untitled lessons'] }];

    await courseCreatorPage.createCourseFromScratch(uniqueName('Reorder lessons'));
    await courseEditorPage.addLesson(1, 'Second lesson');
    await courseEditorPage.moveLessonUp('Second lesson');
    expect(await courseEditorPage.outline()).toEqual(reordered);

    await courseEditorPage.reload();
    expect(await courseEditorPage.outline()).toEqual(reordered);
  });

  // Checks the expected behaviour, so it fails until the app fixes the bug (see docs/DECISIONS.md)
  test(
    'T12 – Text block input has a real accessible name (known bug)',
    { annotation: { type: 'known bug', description: 'A screen reader reads the Text block input as "undefined"' } },
    async ({ courseCreatorPage, courseEditorPage }) => {
      await courseCreatorPage.createCourseFromScratch(uniqueName('Text block'));
      await courseEditorPage.addTextBlock('Some text');
      // Neither empty nor "undefined"
      await expect(courseEditorPage.textBlockInput).not.toHaveAccessibleName(/^(undefined)?$/);
    },
  );

  // Checks the expected behaviour, so it fails until the app fixes the bug (see docs/DECISIONS.md)
  test(
    'T13 – deleted lesson leaves the curriculum at once (known bug)',
    { annotation: { type: 'known bug', description: 'A deleted lesson stays in the curriculum until the page is reloaded' } },
    async ({ courseCreatorPage, courseEditorPage }) => {
      await courseCreatorPage.createCourseFromScratch(uniqueName('Delete lesson'));
      await courseEditorPage.addLesson(1, 'Second lesson');
      const lessonSettingsDialog = await courseEditorPage.openLessonSettings();
      const deleteLessonDialog = await lessonSettingsDialog.clickDeleteLesson();
      await deleteLessonDialog.confirm();
      await expect(courseEditorPage.lessonLinks).toHaveText(['Untitled lessons']);
    },
  );
});
