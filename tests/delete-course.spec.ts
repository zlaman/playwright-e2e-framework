import { expect, test } from '../fixtures/test';
import { uniqueName } from '../utils/unique-name';

test.describe('Delete a course', () => {
  test('T9 – delete the course', async ({ courseCreatorPage, courseEditorPage, coursesPage }) => {
    await courseCreatorPage.createCourseFromScratch(uniqueName('Delete'));
    const settingsDialog = await courseEditorPage.openCourseSettings();
    const deleteCourseDialog = await settingsDialog.clickDeleteCourse();
    await deleteCourseDialog.confirm();

    // This button shows only when there are no courses; the creator opens only when the course limit is free again
    await expect(coursesPage.createFirstCourseButton).toBeVisible();
    await coursesPage.createFirstCourse();
    await expect(courseCreatorPage.titleInput).toBeVisible();
  });
});
