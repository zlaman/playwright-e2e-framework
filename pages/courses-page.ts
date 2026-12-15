import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Course list: /manage/courses
export class CoursesPage {
  readonly page: Page;
  readonly courseTiles: Locator;
  readonly createFirstCourseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // One tile per course; each test id ends with that course's id
    this.courseTiles = page.getByTestId(/^courses-card-grid-card-/);
    // Shown only when the account has no courses
    this.createFirstCourseButton = page.getByTestId('create-product-modal-button');
  }

  async goto(): Promise<void> {
    await step('Opening the course list', async () => {
      await this.page.goto('/manage/courses', { waitUntil: 'domcontentloaded' });
    });
  }

  // Waits until the list has loaded (a course tile or the empty state), then tells which one it is
  async hasCourses(): Promise<boolean> {
    return step('Checking whether any course exists', async () => {
      await this.courseTiles.or(this.createFirstCourseButton).first().waitFor();
      return this.courseTiles.first().isVisible();
    });
  }

  // The tile of one course: its name, its status ("Draft", "Published") and its actions
  courseTile(name: string): Locator {
    return this.courseTiles.filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  // Shown only when there are no courses; opens the course creator
  async createFirstCourse(): Promise<void> {
    await step(`Clicking 'Create a course' button`, async () => {
      await this.createFirstCourseButton.click();
      await this.page.waitForURL(/\/hub\/courses\/outline/, { waitUntil: 'domcontentloaded' });
    });
  }

  // The "Edit" link appears only while the mouse is over a tile
  async openFirstCourse(): Promise<void> {
    await step('Opening the first course in the list', async () => {
      const tile = this.courseTiles.first();
      await tile.hover();
      await tile.getByTestId('course-card-edit-action').click();
    });
  }
}
