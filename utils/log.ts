import { test, type TestInfo } from '@playwright/test';

// Prints a line to the terminal (and the live CI log), prefixed with who printed it:
// [worker-0], [worker-1], ... inside tests; [global] in the global setup and teardown (login, logout).
// Never log a secret: the CI log is public.
export function log(message: string): void {
  const testInfo = currentTestInfo();
  const prefix = testInfo ? `worker-${testInfo.parallelIndex}` : 'global';
  console.log(`[${prefix}] ${message}`);
}

// The running test's info, or undefined outside a test (test.info() throws there)
export function currentTestInfo(): TestInfo | undefined {
  try {
    return test.info();
  } catch {
    return undefined;
  }
}
