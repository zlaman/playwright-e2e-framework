import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Public course page, as an anonymous visitor sees it: /courses/<slug>
// Tests never click "Enroll": a course with an enrollment can't be deleted.
export class PublicCoursePage {
  readonly page: Page;
  readonly curriculumHeading: Locator;
  readonly enrollLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.curriculumHeading = page.getByRole('heading', { name: 'Course curriculum' });
    // "Enroll for free" (top) and "Enroll today" (bottom): links styled as buttons
    this.enrollLink = page.getByRole('link', { name: 'Enroll for free' });
  }

  // Returns the HTTP status: 200 while the course is published, 404 once it is deleted
  async goto(slug: string): Promise<number | undefined> {
    return step(`Opening the public page of course '${slug}'`, async () => {
      const response = await this.page.goto(`/courses/${slug}`, { waitUntil: 'domcontentloaded' });
      return response?.status();
    });
  }

  // A heading with this text (the course name, a chapter name)
  heading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true });
  }
}
