import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['playwright-report/', 'test-results/', 'blob-report/', 'private/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // A missing `await` is the most common cause of random failures in Playwright tests
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  {
    // A dialog object comes only from the page method that opens it, e.g. openCourseSettings()
    files: ['tests/**/*.ts', 'fixtures/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/pages/dialogs/*'],
              message: 'Get dialogs from the page method that opens them, e.g. openCourseSettings().',
            },
          ],
        },
      ],
    },
  },
  {
    ...playwright.configs['flat/recommended'],
    files: ['**/*.ts'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // Ground rule: no fixed sleeps, wait for UI state with web-first assertions
      'playwright/no-wait-for-timeout': 'error',
    },
  },
]);
