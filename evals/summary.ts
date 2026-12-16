// Prints the eval results as a Markdown table, for the Summary page of the GitHub run.
// Plain Node, after `npm run eval`: node summary.ts
import { readFileSync } from 'node:fs';

type Result = {
  success: boolean;
  testCase: { description: string };
  error?: string;
  gradingResult?: { componentResults?: { reason: string }[] };
};

const results: Result[] = JSON.parse(readFileSync('results.json', 'utf8')).results.results;
const passed = results.filter((result) => result.success).length;

console.log(`## Course curricula: ${passed} of ${results.length} checks passed\n`);
console.log('| Result | Course | What the judge says |');
console.log('| --- | --- | --- |');
for (const result of results) {
  const reason = result.gradingResult?.componentResults?.[0]?.reason ?? result.error ?? '';
  // A line break or a "|" would break the table
  const oneLine = reason.replace(/\s+/g, ' ').replaceAll('|', '\\|');
  console.log(`| ${result.success ? '✅ pass' : '❌ fail'} | ${result.testCase.description} | ${oneLine} |`);
}
