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
  // In its own browser context with no login, as an anonymous visitor
  publicCoursePage: async ({ browser, browserConsole }, use) => {
    const context = await browser.newContext({
      baseURL: env.baseUrl,
      viewport: { width: 1920, height: 1080 },
      storageState: { cookies: [], origins: [] },
    });
    await collectConsole(context, browserConsole);
    await use(new PublicCoursePage(await context.newPage()));
    await context.close();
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
