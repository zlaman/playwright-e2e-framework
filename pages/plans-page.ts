import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Plans page: /manage/subscription. Read only: tests never click "Upgrade".
export class PlansPage {
  readonly page: Page;
  readonly currentPlan: Locator;

  constructor(page: Page) {
    this.page = page;
    // "You are currently on Free": the plan's name, e.g. "Free", "Start", "Grow"
    this.currentPlan = page.getByTestId('current-plan__badge');
  }

  async goto(): Promise<void> {
    await step('Opening the Plans page', async () => {
      await this.page.goto('/manage/subscription', { waitUntil: 'domcontentloaded' });
    });
  }
}
