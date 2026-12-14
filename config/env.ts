// The only file that reads process.env. Everything else imports `env` from here.
// Locally the values come from .env (see .env.example); in CI from GitHub Secrets and Variables.
import { config } from 'dotenv';

config({ path: '.env', quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Add it to .env (see .env.example), or to the CI secrets/variables.`);
  }
  return value;
}

function booleanValue(name: string, defaultValue: boolean): boolean {
  const value = process.env[name];
  if (value === undefined || value === '') {
    return defaultValue;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new Error(`${name} must be "true" or "false", got "${value}".`);
}

function workerCount(isCI: boolean): number | undefined {
  const value = process.env.WORKERS;
  if (!value) {
    // undefined lets Playwright choose (half of the CPU cores)
    return isCI ? 2 : undefined;
  }
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`WORKERS must be a whole number of at least 1, got "${value}".`);
  }
  return count;
}

const isCI = Boolean(process.env.CI);

// Required values are read when first used (getters), not when this file loads,
// so commands that don't need them (e.g. listing tests) work without secrets.
export const env = {
  isCI,
  workers: workerCount(isCI),
  get baseUrl(): string {
    return required('BASE_URL');
  },
  get userEmail(): string {
    return required('USER_EMAIL');
  },
  get userPassword(): string {
    return required('USER_PASSWORD');
  },
  get cleanupAfterTest(): boolean {
    return booleanValue('CLEANUP_AFTER_TEST', false);
  },
  get headless(): boolean {
    return booleanValue('HEADLESS', false);
  },
};
