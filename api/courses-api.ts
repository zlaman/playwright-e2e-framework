import type { BrowserContext } from '@playwright/test';
import { env } from '../config/env';
import { hideSecrets } from '../utils/hide-secrets';
import { log } from '../utils/log';
import { step } from '../utils/step';

// Thinkific's own API, the one its pages use. It is internal and can change without notice, so only the cleanup uses it,
// because it is much faster than the UI. Tests check the app through the UI (see docs/DECISIONS.md).
export class CoursesApi {
  readonly context: BrowserContext;

  constructor(context: BrowserContext) {
    this.context = context;
  }

  // Needs no open page, so it can run before the test opens one
  async deleteAllCourses(): Promise<void> {
    await step('Deleting all courses through the API', async () => {
      const answer = await this.send('CourseIds', 'query CourseIds { courses(filter: { isArchived: false }) { edges { node { id } } } }');
      // The ids in the answer, e.g. {"node":{"id":"Q291cnNlLTM2MTM5NTA="}}
      const courseIds = [...answer.matchAll(/"id":"([^"]+)"/g)].map((match) => match[1]);
      for (const courseId of courseIds) {
        await this.deleteCourse(courseId);
      }
    });
  }

  // Sends what the "Delete course" button sends. The app refuses when the course has enrollments.
  private async deleteCourse(courseId: string): Promise<void> {
    await step(`Deleting course '${courseId}'`, async () => {
      const answer = await this.send(
        'DeleteCourse',
        'mutation DeleteCourse($id: ID!) { deleteCourse(input: { id: $id }) { userErrors { message } } }',
        { id: courseId },
      );
      if (!answer.includes('"userErrors":null')) {
        throw new Error(`Thinkific did not delete course '${courseId}': ${hideSecrets(answer.slice(0, 300))}`);
      }
    });
  }

  // Uses the cookies of the logged-in user. Node's `fetch` on purpose, not Playwright's `page.request`: when that one
  // times out, its error prints all headers, so the login cookies would end up in the public log and report.
  private async send(operationName: string, query: string, variables = {}): Promise<string> {
    const url = new URL('/api/graphql', env.baseUrl).href;
    const cookies = await this.context.cookies(url);
    const start = Date.now();
    // Every call gets a line in the log, without headers and cookies
    const logCall = (result: string) => log(`API: POST ${url} (${operationName}) → ${result} in ${Date.now() - start} ms`);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; '),
      },
      body: JSON.stringify({ operationName, query, variables }),
      signal: AbortSignal.timeout(15_000),
    }).catch((error: Error) => {
      logCall(`failed (${error.message})`);
      throw error;
    });
    logCall(String(response.status));
    const answer = await response.text();
    // GraphQL answers 200 also when it refuses, so check the content too
    if (!response.ok || !answer.startsWith('{"data":')) {
      throw new Error(`Thinkific's API answered ${response.status}: ${hideSecrets(answer.slice(0, 300))}`);
    }
    return answer;
  }
}
