// No data-qa attributes on this page, so locators use role and accessible name
import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Sign-in page: /users/sign_in
export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;
  readonly titleElement: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.getByRole('textbox', { name: 'Email (required)' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password (required)' });
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
    this.titleElement = page.locator('head > title'); // Not visible on the page, so it has no role or label
  }

  async goto(): Promise<void> {
    await step('Opening the sign-in page', async () => {
      await this.page.goto('/users/sign_in', { waitUntil: 'domcontentloaded' });
    });
  }

  // The email and password are secrets, so the step title doesn't show them
  async signIn(email: string, password: string): Promise<void> {
    await step('Signing in', async () => {
      await this.emailInput.fill(email);
      await this.passwordInput.fill(password);
      await this.signInButton.click();
    });
  }

  // Not page.title(): it has no time limit, so it would hang on a busy page
  async pageTitle(): Promise<string | null> {
    return step('Reading the page title', async () => {
      return this.titleElement.textContent({ timeout: 5_000 });
    });
  }
}
