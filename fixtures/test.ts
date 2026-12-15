// Our `test`: Playwright's test plus page objects and the course cleanup. Tests import `test` and `expect` from here.
import { test as base, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { env } from '../config/env';
import { CourseCreatorPage } from '../pages/course-creator-page';
import { CourseEditorPage } from '../pages/course-editor-page';
import { CoursesPage } from '../pages/courses-page';
import { DashboardPage } from '../pages/dashboard-page';
import { PlansPage } from '../pages/plans-page';
import { PublicCoursePage } from '../pages/public-course-page';
import { authFile } from '../tests/global-setup';
import { collectConsole } from '../utils/browser-console';
import { log } from '../utils/log';

export { expect } from '@playwright/test';

type Fixtures = {
  dashboardPage: DashboardPage;
  courseCreatorPage: CourseCreatorPage;
  courseEditorPage: CourseEditorPage;
  coursesPage: CoursesPage;
  plansPage: PlansPage;
  publicCoursePage: PublicCoursePage;
  savedLogin: void;
  browserConsole: string[];
  logTestName: void;
  alwaysDeleteCourse: boolean;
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

  // Runs for every test (auto), before the browser opens: logs when the test starts and how it ended.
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

  // Runs for every test (auto): attaches the browser console and the app's red messages to the report, also for
  // passed tests.
  // Defined before zeroCourses, so the log covers the setup and cleanup too.
  browserConsole: [
    async ({ context }, use, testInfo) => {
      const lines: string[] = [];
      await collectConsole(context, lines);
      await use(lines);
      const body = lines.join('\n') || 'The browser console was empty.';
      await testInfo.attach('browser-console.txt', { body, contentType: 'text/plain' });
    },
    { auto: true },
  ],

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  courseCreatorPage: async ({ page }, use) => {
    await use(new CourseCreatorPage(page));
  },
  courseEditorPage: async ({ page }, use) => {
    await use(new CourseEditorPage(page));
  },
  coursesPage: async ({ page }, use) => {
    await use(new CoursesPage(page));
  },
  plansPage: async ({ page }, use) => {
    await use(new PlansPage(page));
  },
  // As an anonymous visitor: its own browser context with an empty login. Its other settings come from the config.
  publicCoursePage: async ({ browser, browserConsole }, use) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    await collectConsole(context, browserConsole);
    await use(new PublicCoursePage(await context.newPage()));
    await context.close();
  },

  // A setting, off by default. Tests that publish a course turn it on: test.use({ alwaysDeleteCourse: true })
  alwaysDeleteCourse: [false, { option: true }],

  // Runs for every test (auto): starts it from an account with zero courses.
  // With CLEANUP_AFTER_TEST=true or alwaysDeleteCourse it also deletes the test's course at the end, even when the
  // test failed or timed out. Has its own time limit, shared by both deletes, so it doesn't use up the test's time.
  zeroCourses: [
    async ({ page, alwaysDeleteCourse }, use) => {
      await deleteAllCourses(page);
      await use();
      if (env.cleanupAfterTest || alwaysDeleteCourse) {
        await deleteAllCourses(page);
      }
    },
    { auto: true, timeout: 120_000 },
  ],
});
