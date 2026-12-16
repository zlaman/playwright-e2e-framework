import type { BrowserContext } from '@playwright/test';
import { env } from '../config/env';
import { hideSecrets } from '../utils/hide-secrets';
import { log } from '../utils/log';
import { step } from '../utils/step';

// The parts of the API's answers that are used here. Each call fills only its own part.
type ApiData = {
  courses: { edges: { node: { id: string } }[] };
  deleteCourse: { userErrors: { message: string }[] | null };
};
type ApiAnswer = { data?: ApiData | null; errors?: { message: string }[] };

// The API that the app's own pages use. It is undocumented and can change without notice, so only the cleanup uses it,
// because it is much faster than the UI. Tests check the app through the UI (see docs/DECISIONS.md).
export class CoursesApi {
  readonly context: BrowserContext;

  constructor(context: BrowserContext) {
    this.context = context;
  }

  // Needs no open page, so it can run before the test opens one
  async deleteAllCourses(): Promise<void> {
    await step('Deleting all courses through the API', async () => {
      const data = await this.send('CourseIds', 'query CourseIds { courses(filter: { isArchived: false }) { edges { node { id } } } }');
      for (const course of data.courses.edges) {
        await this.deleteCourse(course.node.id);
      }
    });
  }

  // Sends what the "Delete course" button sends. The app refuses when the course has enrollments.
  private async deleteCourse(courseId: string): Promise<void> {
    await step(`Deleting course '${courseId}'`, async () => {
      const data = await this.send(
        'DeleteCourse',
        'mutation DeleteCourse($id: ID!) { deleteCourse(input: { id: $id }) { userErrors { message } } }',
        { id: courseId },
      );
      const { userErrors } = data.deleteCourse;
      if (userErrors && userErrors.length > 0) {
        throw new Error(`Thinkific did not delete course '${courseId}': ${hideSecrets(JSON.stringify(userErrors))}`);
      }
    });
  }

  // Uses the cookies of the logged-in user. Node's `fetch` on purpose, not Playwright's `page.request`: when that one
  // times out, its error prints all headers, so the login cookies would end up in the public log and report.
  private async send(operationName: string, query: string, variables = {}): Promise<ApiData> {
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
    const text = await response.text();
    let answer: ApiAnswer = {};
    try {
      answer = JSON.parse(text);
    } catch {
      // Not JSON: an error page (e.g. a bot check) or a cut-off answer. The check below reports it.
    }
    // GraphQL answers 200 also when something went wrong, so check the content too
    if (!response.ok || !answer.data || answer.errors) {
      // Hide first, then cut: half an email would not be recognized
      throw new Error(`Thinkific's API answered ${response.status}: ${hideSecrets(text).slice(0, 300)}`);
    }
    return answer.data;
  }
}
