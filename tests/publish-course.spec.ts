import { expect, test } from '../fixtures/test';
import { uniqueName } from '../utils/unique-name';

// A published course is public and anyone can enroll, so delete it even when the test fails
test.use({ alwaysDeleteCourse: true });

test.describe('Publish and access a course', () => {
  test('T10 – publish the course and access it', { tag: '@smoke' }, async ({ courseCreatorPage, courseEditorPage, publicCoursePage }) => {
    const name = uniqueName('Publish');
    const sentence = `Hello from ${name}`;

    // Works around the bug in T11: "Start from scratch" ignores the typed title, so name the course in its settings
    await courseCreatorPage.createCourseFromScratch(uniqueName('Not named yet'));
    const settingsDialog = await courseEditorPage.openCourseSettings();
    await expect(settingsDialog.courseNameInput).not.toHaveValue(''); // The current name has loaded
    await settingsDialog.fillCourseName(name);
    await settingsDialog.save();
    await expect(settingsDialog.statusMessage).toHaveText('Success: Settings saved.');
    const slug = await settingsDialog.courseSlug();
    await settingsDialog.close();
    await courseEditorPage.addTextBlock(sentence);

    const publishNowDialog = await courseEditorPage.openPublishNow();
    const publishedDialog = await publishNowDialog.publish();
    await expect(publishedDialog.dialog).toContainText('Your course is published');
    await publishedDialog.close();
    await expect(courseEditorPage.publishChangesButton).toBeVisible();

    // As a visitor without login. Never click the enroll link: an enrolled course can't be deleted.
    expect(await publicCoursePage.goto(slug), 'Public page while published').toBe(200);
    await expect(publicCoursePage.heading(name)).toBeVisible();
    await expect(publicCoursePage.curriculumHeading).toBeVisible();
    await expect(publicCoursePage.heading('Untitled chapter')).toBeVisible();
    await expect(publicCoursePage.enrollLink).toBeVisible();

    await courseEditorPage.openPreview();
    await expect(courseEditorPage.previewContent).toContainText(sentence);
    await courseEditorPage.closePreview();

    const settingsBeforeDelete = await courseEditorPage.openCourseSettings();
    const deleteCourseDialog = await settingsBeforeDelete.clickDeleteCourse();
    await deleteCourseDialog.confirm();
    expect(await publicCoursePage.goto(slug), 'Public page after the delete').toBe(404);
  });
});
