import { expect, test } from '../fixtures/test';
import type { Chapter } from '../types/chapter';
import { uniqueName } from '../utils/unique-name';

// The AI decides how many chapters to write and what they say, so this checks only that nothing is empty.
// Whether the outline is any good is a job for LLM evals, not for UI tests.
function expectCompleteOutline(outline: Chapter[]): void {
  expect(outline.length, 'Number of chapters').toBeGreaterThanOrEqual(1);
  for (const chapter of outline) {
    expect(chapter.name, 'Chapter name').not.toBe('');
    expect(chapter.lessons.length, `Number of lessons in '${chapter.name}'`).toBeGreaterThanOrEqual(1);
    expect(chapter.lessons, `Lesson names in '${chapter.name}'`).not.toContain('');
  }
}

test.describe('Create a course', () => {
  test('T1 – empty submit in the course creator is rejected', async ({ courseCreatorPage }) => {
    await courseCreatorPage.goto();
    await courseCreatorPage.buildCurriculum();

    // The error message is the field's accessible description, so it must sit under the right field
    await expect(courseCreatorPage.titleInput).toHaveAccessibleDescription('Course title is required.');
    await expect(courseCreatorPage.descriptionInput).toHaveAccessibleDescription('Curriculum description is required.');
    await expect(courseCreatorPage.titleInput).toHaveAttribute('aria-invalid', 'true');
    await expect(courseCreatorPage.descriptionInput).toHaveAttribute('aria-invalid', 'true');
  });

  test(
    'T2 – create a course with AI from a description',
    { tag: '@smoke' },
    async ({ dashboardPage, courseCreatorPage, courseEditorPage, coursesPage, page }, testInfo) => {
      const title = uniqueName('Composting');

      await dashboardPage.goto();
      const chooseProductDialog = await dashboardPage.openCreateDialog();
      await chooseProductDialog.chooseCourse();
      await courseCreatorPage.fillTitle(title);
      await courseCreatorPage.fillDescription('A beginner course on composting at home: bins, greens and browns, problems.');
      await courseCreatorPage.generateCurriculum();

      const preview = await courseCreatorPage.previewOutline();
      await testInfo.attach('outline.json', { body: JSON.stringify(preview, null, 2), contentType: 'application/json' });
      await expect(courseCreatorPage.previewTitle).toHaveText(title);
      expectCompleteOutline(preview);

      await courseCreatorPage.createCourse();
      await testInfo.attach('course-url.txt', { body: page.url(), contentType: 'text/plain' });
      await expect(courseEditorPage.heading).toHaveText(`Edit ${title}`);
      expect(await courseEditorPage.outline()).toEqual(preview);

      await coursesPage.goto();
      await expect(coursesPage.courseTile(title)).toContainText('Draft');
    },
  );

  test('T3 – create a course with AI from a pasted curriculum', async ({ courseCreatorPage, courseEditorPage }) => {
    const title = uniqueName('Cold brew coffee');
    const pastedCurriculum = `Chapter 1: Equipment
- Choosing beans
- Grinders and filters
Chapter 2: Brewing
- Ratio and steep time
- Filtering and storage
Chapter 3: Serving
- Recipes with milk and ice`;

    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(title);
    await courseCreatorPage.fillDescription(pastedCurriculum);
    await courseCreatorPage.generateCurriculum();

    const preview = await courseCreatorPage.previewOutline();
    await expect(courseCreatorPage.previewTitle).toHaveText(title);
    expectCompleteOutline(preview);

    await courseCreatorPage.createCourse();
    expect(await courseEditorPage.outline()).toEqual(preview);
  });

  test('T4 – rebuild the curriculum', async ({ courseCreatorPage }) => {
    const newTitle = uniqueName('Composting, rebuilt');

    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(uniqueName('Composting'));
    await courseCreatorPage.fillDescription('A beginner course on composting at home: bins, greens and browns, problems.');
    await courseCreatorPage.generateCurriculum();
    const firstOutline = await courseCreatorPage.previewOutline();

    await courseCreatorPage.fillTitle(newTitle);
    await courseCreatorPage.generateCurriculum();
    const secondOutline = await courseCreatorPage.previewOutline();

    // The preview takes over a new title only when it is rebuilt
    await expect(courseCreatorPage.previewTitle).toHaveText(newTitle);
    expectCompleteOutline(secondOutline);
    // Not a check of the AI's text: a user who clicks "Rebuild" expects something new
    expect(secondOutline, 'The rebuild gives a different curriculum').not.toEqual(firstOutline);
  });

  test('T15 – the AI curriculum starts with an introduction', async ({ courseCreatorPage, page }) => {
    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle('Composting');
    await courseCreatorPage.fillDescription('A beginner course on composting at home.');
    await courseCreatorPage.generateCurriculum();

    const preview = await courseCreatorPage.previewOutline();
    expect(preview).toHaveLength(5);
    expect(preview[0].name).toBe('Introduction to Composting');
    await expect(page.locator('main > div > div:last-child button')).toBeVisible();
  });

  test('T14 – a second course is blocked on the free plan', async ({ plansPage, courseCreatorPage, coursesPage }) => {
    await plansPage.goto();
    await expect(plansPage.currentPlan, 'This test needs an account on the Free plan').toHaveText('Free');

    await courseCreatorPage.createCourseFromScratch(uniqueName('First course'));
    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(uniqueName('Second course'));
    await courseCreatorPage.clickStartFromScratch();
    await expect(courseCreatorPage.startFromScratchError).toContainText('Upgrade now to get unlimited courses');

    await coursesPage.goto();
    await expect(coursesPage.courseTiles).toHaveCount(1);
  });

  // Checks the expected behaviour, so it fails until the app fixes the bug (see docs/DECISIONS.md)
  test(
    'T11 – "Start from scratch" uses the typed title (known bug)',
    { annotation: { type: 'known bug', description: 'The typed title is ignored: the course is named "New course"' } },
    async ({ courseCreatorPage, courseEditorPage }) => {
      const title = uniqueName('Start from scratch');
      await courseCreatorPage.createCourseFromScratch(title);
      await expect(courseEditorPage.heading).toHaveText(`Edit ${title}`);
    },
  );
});
