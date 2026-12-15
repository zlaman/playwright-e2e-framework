import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// AI course creator: /hub/courses/outline ("Build a course curriculum")
export class CourseCreatorPage {
  readonly page: Page;
  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly buildCurriculumButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.titleInput = page.getByTestId('ai-outline-name-input');
    this.descriptionInput = page.getByTestId('ai-outline-prompt-input');
    this.buildCurriculumButton = page.getByTestId('ai-outline-build-curriculum-button');
  }

  async goto(): Promise<void> {
    await step('Opening the course creator', async () => {
      await this.page.goto('/hub/courses/outline');
    });
  }

  async buildCurriculum(): Promise<void> {
    await step(`Clicking 'Build curriculum' button`, async () => {
      await this.buildCurriculumButton.click();
    });
  }
}
