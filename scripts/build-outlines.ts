// Builds one course outline with the app's AI for each topic in evals/topics.json and saves them all to
// evals/outlines.json, in the format Promptfoo reads. Creates no course: it stops at the preview.
// Uses Playwright's own `test`, not the one from fixtures/, because that one first deletes the account's courses.
import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import topics from '../evals/topics.json';
import { CourseCreatorPage } from '../pages/course-creator-page';
import type { Chapter } from '../types/chapter';

// The outline as plain text for the judge: "1. Chapter", then one "- Lesson" line per lesson
function outlineAsText(outline: Chapter[]): string {
  const lines: string[] = [];
  for (const [index, chapter] of outline.entries()) {
    lines.push(`${index + 1}. ${chapter.name}`);
    for (const lesson of chapter.lessons) {
      lines.push(`- ${lesson}`);
    }
  }
  return lines.join('\n');
}

test('Build the outlines for the eval', async ({ page }) => {
  const courseCreatorPage = new CourseCreatorPage(page);
  const savedOutlines = [];

  for (const { title, description } of topics) {
    await courseCreatorPage.goto();
    await courseCreatorPage.fillTitle(title);
    await courseCreatorPage.fillDescription(description);
    await courseCreatorPage.generateCurriculum();
    const outline = await courseCreatorPage.previewOutline();
    expect(outline.length, `Number of chapters in '${title}'`).toBeGreaterThanOrEqual(1);
    savedOutlines.push({ description: title, vars: { title, description, outline: outlineAsText(outline) } });
  }

  writeFileSync('evals/outlines.json', JSON.stringify(savedOutlines, null, 2) + '\n');
});
