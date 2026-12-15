// No data-qa attributes on this page, so locators use role and accessible name
import type { Locator, Page } from '@playwright/test';
import { step } from '../utils/step';

// Sign-in page: /users/sign_in
export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.getByRole('textbox', { name: 'Email (required)' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password (required)' });
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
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
}
