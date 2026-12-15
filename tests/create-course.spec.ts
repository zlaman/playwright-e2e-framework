import { expect, test } from '../fixtures/test';
import type { Chapter } from '../types/chapter';
import { uniqueName } from '../utils/unique-name';

// AI text differs on every run, so this checks the structure and the topic, not the exact names
function expectGoodOutline(outline: Chapter[], topic: string): void {
  expect(outline.length, 'Number of chapters').toBeGreaterThanOrEqual(3);
  for (const chapter of outline) {
    expect(chapter.name, 'Chapter name').not.toBe('');
    expect(chapter.lessons.length, `Number of lessons in '${chapter.name}'`).toBeGreaterThanOrEqual(1);
    expect(chapter.lessons, `Lesson names in '${chapter.name}'`).not.toContain('');
  }
  expect(JSON.stringify(outline).toLowerCase(), 'The outline mentions the topic').toContain(topic);
}

// The AI may change capital letters and the "Chapter 1: " prefix of a pasted curriculum, so compare without them
function simplifyNames(outline: Chapter[]): Chapter[] {
  return outline.map((chapter) => ({
    name: chapter.name.toLowerCase().replace(/^chapter \d+: /, ''),
    lessons: chapter.lessons.map((lesson) => lesson.toLowerCase()),
  }));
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
      expectGoodOutline(preview, 'compost');

      await courseCreatorPage.createCourse();
      await testInfo.attach('course-url.txt', { body: page.url(), contentType: 'text/plain' });
      await expect(courseEditorPage.heading).toHaveText(`Edit ${title}`);
      expect(await courseEditorPage.outline()).toEqual(preview);

      await coursesPage.goto();
      await expect(coursesPage.courseTile(title)).toContainText('Draft');
    },
  );

  test('T3 – create a course with AI from a pasted curriculum', async ({ courseCreatorPage, courseEditorPage }) => {
    const pastedCurriculum = `Chapter 1: Equipment
- Choosing beans
- Grinders and filters
Chapter 2: Brewing
- Ratio and steep time
- Filtering and storage
Chapter 3: Serving
- Recipes with milk and ice`;

    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(uniqueName('Cold brew coffee'));
    await courseCreatorPage.fillDescription(pastedCurriculum);
    await courseCreatorPage.generateCurriculum();

    // The AI may add chapters of its own after the pasted ones
    const preview = await courseCreatorPage.previewOutline();
    expect(simplifyNames(preview).slice(0, 3)).toEqual([
      { name: 'equipment', lessons: ['choosing beans', 'grinders and filters'] },
      { name: 'brewing', lessons: ['ratio and steep time', 'filtering and storage'] },
      { name: 'serving', lessons: ['recipes with milk and ice'] },
    ]);

    await courseCreatorPage.createCourse();
    expect(await courseEditorPage.outline()).toEqual(preview);
  });

  test('T4 – rebuild the curriculum', async ({ courseCreatorPage }) => {
    const title = uniqueName('Composting');

    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(title);
    await courseCreatorPage.fillDescription('A beginner course on composting at home: bins, greens and browns, problems.');
    await courseCreatorPage.generateCurriculum();
    const firstOutline = await courseCreatorPage.previewOutline();
    await courseCreatorPage.generateCurriculum();
    const secondOutline = await courseCreatorPage.previewOutline();

    await expect(courseCreatorPage.previewTitle).toHaveText(title);
    expectGoodOutline(secondOutline, 'compost');
    expect(secondOutline, 'The rebuild gives a new outline').not.toEqual(firstOutline);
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
