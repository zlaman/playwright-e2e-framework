// Our `test`: Playwright's test plus page objects and the course cleanup. Tests import `test` and `expect` from here.
import { test as base, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { env } from '../config/env';
import { CourseCreatorPage } from '../pages/course-creator-page';
import { CourseEditorPage } from '../pages/course-editor-page';
import { CoursesPage } from '../pages/courses-page';
import { authFile } from '../tests/global-setup';
import { log } from '../utils/log';

export { expect } from '@playwright/test';

type Fixtures = {
  courseCreatorPage: CourseCreatorPage;
  coursesPage: CoursesPage;
  savedLogin: void;
  logTestName: void;
  zeroCourses: void;
};

// The free plan allows one course, so a leftover course would block the course creator
async function deleteAllCourses(page: Page): Promise<void> {
  const coursesPage = new CoursesPage(page);
  const courseEditorPage = new CourseEditorPage(page);
  await coursesPage.goto();
  while (await coursesPage.hasCourses()) {
    await coursesPage.openFirstCourse();
    const settingsDialog = await courseEditorPage.openCourseSettings();
    const deleteDialog = await settingsDialog.clickDeleteCourse();
    await deleteDialog.confirm(); // Returns to the course list
  }
}

export const test = base.extend<Fixtures>({
  // Runs first for every test (auto): a clear message instead of "Error reading storage state" when the saved
  // login is missing. The VS Code extension runs global setup only once per session, and every terminal or CI run
  // deletes the file when it logs out.
  savedLogin: [
    async ({}, use) => {
      if (!existsSync(authFile)) {
        throw new Error('Not logged in (no saved login). In VS Code: Testing → Playwright → Setup → "Run global setup", then run again.');
      }
      await use();
    },
    { auto: true },
  ],

  courseCreatorPage: async ({ page }, use) => {
    await use(new CourseCreatorPage(page));
  },
  coursesPage: async ({ page }, use) => {
    await use(new CoursesPage(page));
  },

  // Runs for every test (auto), before the other fixtures: logs when the test starts and how it ended.
  // Playwright's list reporter prints a test only when it ends, so the steps before that had no test name.
  logTestName: [
    async ({}, use, testInfo) => {
      const name = testInfo.titlePath.slice(1).join(' › '); // Leave out the file name
      log(`Starting test: ${name}`);
      await use();
      log(`Finished test: ${name} – ${testInfo.status}`);
    },
    { auto: true },
  ],

  // Runs for every test (auto): starts it from an account with zero courses.
  // With CLEANUP_AFTER_TEST=true it also deletes the test's course at the end.
  zeroCourses: [
    async ({ page }, use) => {
      await deleteAllCourses(page);
      await use();
      if (env.cleanupAfterTest) {
        await deleteAllCourses(page);
      }
    },
    { auto: true },
  ],
});
