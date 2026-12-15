import { test } from '@playwright/test';
import { currentTestInfo, log } from './log';

// Every page-object method runs through step(), e.g. step(`Filling '${title}' in 'Course title' field`, ...):
// - the HTML report and trace show it as a named step, with the Playwright actions nested inside;
// - the terminal (and the live CI log) prints it, so you can follow a running test.
// Never put a secret in a title: titles end up in the terminal, the public CI log and the published report.
export async function step<T>(title: string, body: () => Promise<T>): Promise<T> {
  log(title);
  if (!currentTestInfo()) {
    return body(); // Global setup and teardown are not tests, so there is no report to add a step to
  }
  return test.step(title, body);
}
