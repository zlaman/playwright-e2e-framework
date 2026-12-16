import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';
import type { Chapter } from '../types/chapter';

// AI generation takes ~5–6 s; 20 s leaves room for a slow day, and two builds (T4) still fit in a test's 60 s.
// Every other action has 15 s (playwright.config.ts).
const aiGenerationTimeout = 20_000;

// AI course creator: /hub/courses/outline ("Build a course curriculum")
export class CourseCreatorPage {
  readonly page: Page;
  readonly pageIsRunning: Locator;
  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly buildCurriculumButton: Locator;
  readonly startFromScratchButton: Locator;
  readonly startFromScratchError: Locator;
  readonly createCourseButton: Locator;
  readonly generatingOutline: Locator;
  readonly previewTitle: Locator;
  readonly previewChapters: Locator;

  constructor(page: Page) {
    this.page = page;
    // The server sends the form ready-made, so it shows before its code runs, and clicks made then are lost.
    // Next.js (the app's framework) adds this invisible element once the code runs.
    this.pageIsRunning = page.locator('next-route-announcer');
    this.titleInput = page.getByTestId('ai-outline-name-input');
    this.descriptionInput = page.getByTestId('ai-outline-prompt-input');
    // Its text changes: "Build curriculum" → "Building curriculum..." → "Rebuild curriculum"
    this.buildCurriculumButton = page.getByTestId('ai-outline-build-curriculum-button');
    this.startFromScratchButton = page.getByTestId('ai-outline-start-from-scratch');
    // Shown on the free plan when the account already has its one course
    this.startFromScratchError = page.getByTestId('ai-outline-start-from-scratch-error');
    this.createCourseButton = page.getByTestId('ai-outline-create-button');
    // Placeholder shown while the AI writes the outline
    this.generatingOutline = page.getByTestId('ai-outline-loading');
    this.previewTitle = page.getByTestId('ai-outline-preview-course-title');
    this.previewChapters = page.getByTestId('ai-outline-preview-chapter');
  }

  async goto(): Promise<void> {
    await step('Opening the course creator', async () => {
      await this.page.goto('/hub/courses/outline', { waitUntil: 'domcontentloaded' });
      await this.pageIsRunning.waitFor({ state: 'attached' });
    });
  }

  async fillTitle(title: string): Promise<void> {
    await step(`Filling '${title}' in 'Course title' field`, async () => {
      await this.pageIsRunning.waitFor({ state: 'attached' }); // Tests can also get here from the dashboard
      await this.titleInput.fill(title);
    });
  }

  async fillDescription(description: string): Promise<void> {
    await step(`Filling '${description}' in 'Paste a curriculum or describe your course' field`, async () => {
      await this.descriptionInput.fill(description);
    });
  }

  // Only clicks: with empty fields the page shows errors and the AI never starts
  async buildCurriculum(): Promise<void> {
    await step(`Clicking 'Build curriculum' button`, async () => {
      await this.buildCurriculumButton.click();
    });
  }

  // Builds (or rebuilds) the outline with AI and waits until it is ready
  async generateCurriculum(): Promise<void> {
    await step(`Clicking 'Build curriculum' button and waiting for the AI curriculum`, async () => {
      await this.buildCurriculumButton.click();
      await this.generatingOutline.waitFor();
      await this.buildCurriculumButton.filter({ hasText: 'Rebuild curriculum' }).waitFor({ timeout: aiGenerationTimeout });
    });
  }

  // The outline shown in the preview, e.g. [{ name: 'Getting started', lessons: ['Choosing a bin', ...] }, ...]
  async previewOutline(): Promise<Chapter[]> {
    return step('Reading the curriculum preview', async () => {
      const chapters: Chapter[] = [];
      for (const chapter of await this.previewChapters.all()) {
        const name = await chapter.getByRole('paragraph').innerText();
        const lessons = await chapter.getByTestId('ai-outline-preview-lesson').allInnerTexts();
        chapters.push({ name, lessons });
      }
      return chapters;
    });
  }

  // Creates the course from the outline; the course editor opens
  async createCourse(): Promise<void> {
    await step(`Clicking 'Create course' button`, async () => {
      await this.createCourseButton.click();
      await this.page.waitForURL(/\/manage\/courses\/\d+/, { waitUntil: 'domcontentloaded' });
    });
  }

  // Only clicks: on the free plan, with a course in the account, the page shows an error and creates nothing
  async clickStartFromScratch(): Promise<void> {
    await step(`Clicking 'Start from scratch' button`, async () => {
      await this.startFromScratchButton.click();
    });
  }

  // Creates an empty course without AI ("Untitled chapter" with one lesson); the course editor opens
  async startFromScratch(): Promise<void> {
    await step(`Clicking 'Start from scratch' button`, async () => {
      await this.startFromScratchButton.click();
      await this.page.waitForURL(/\/manage\/courses\/\d+/, { waitUntil: 'domcontentloaded' });
    });
  }

  // Shortcut for tests that need a course but don't test the AI
  async createCourseFromScratch(title: string): Promise<void> {
    await step(`Creating course '${title}' from scratch`, async () => {
      await this.goto();
      await this.fillTitle(title);
      await this.startFromScratch();
    });
  }
}
