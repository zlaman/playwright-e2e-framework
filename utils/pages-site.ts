import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The GitHub Pages site with the reports of the last runs:
//   index.html             opens the latest report
//   runs/index.html        lists the runs
//   runs/<name>/           one report, plus run.json with the details shown in the list
//   evals/index.html       the report of the LLM eval: evals.yml puts it there, and nothing here touches it

// A report with failed tests is about 100 MB and a Pages site may have 1 GB (see docs/DECISIONS.md)
const runsToKeep = 5;

export type Run = {
  name: string; // <run number>-<attempt>, e.g. "12-1"; for a local run e.g. "local-2026-12-15"
  date: string; // when it was published, e.g. "2026-12-15T20:00:00.000Z"
  suite: string;
  tag: string;
  result: string;
  url: string; // the run on GitHub Actions; empty for a local run
};

// Adds the report to the site, deletes the oldest runs and rebuilds both index pages
export function addRunToSite(siteFolder: string, reportFolder: string, run: Run): void {
  const runsFolder = join(siteFolder, 'runs');
  const runFolder = join(runsFolder, run.name);
  // Publishing the same run again replaces its report
  rmSync(runFolder, { recursive: true, force: true });
  cpSync(reportFolder, runFolder, { recursive: true });
  writeFileSync(join(runFolder, 'run.json'), JSON.stringify(run));

  // Keeps the last runs on GitHub, and the last local run however old it is
  const runs = readRuns(runsFolder);
  const lastGitHubRuns = runs.filter((run) => !isLocalRun(run)).slice(0, runsToKeep);
  const lastLocalRun = runs.find(isLocalRun);
  const keptRuns = runs.filter((run) => lastGitHubRuns.includes(run) || run === lastLocalRun);
  for (const oldRun of runs.filter((run) => !keptRuns.includes(run))) {
    rmSync(join(runsFolder, oldRun.name), { recursive: true });
  }
  writeFileSync(join(runsFolder, 'index.html'), runsPage(keptRuns));
  writeFileSync(join(siteFolder, 'index.html'), redirectPage(keptRuns[0]));
  // Tells GitHub to serve the files as they are, without building them with Jekyll
  writeFileSync(join(siteFolder, '.nojekyll'), '');
}

// A run from a developer's computer has no page on GitHub Actions
function isLocalRun(run: Run): boolean {
  return run.url === '';
}

// Last published first, so a re-run of an old run counts as new
function readRuns(runsFolder: string): Run[] {
  return readdirSync(runsFolder)
    .map((name) => join(runsFolder, name, 'run.json'))
    .filter((file) => existsSync(file))
    .map((file) => JSON.parse(readFileSync(file, 'utf8')) as Run)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// "4-1" → "Run #4", "4-2" → "Run #4, attempt 2" (the same run started again with "Re-run jobs")
function runTitle(run: Run): string {
  if (isLocalRun(run)) {
    return 'Local run';
  }
  const [number, attempt] = run.name.split('-');
  return attempt === '1' ? `Run #${number}` : `Run #${number}, attempt ${attempt}`;
}

function runDetails(run: Run): string {
  return isLocalRun(run) ? "Run on a developer's computer" : `<a href="${run.url}">Run on GitHub</a>`;
}

function redirectPage(latestRun: Run): string {
  return `<!doctype html>
<meta charset="utf-8">
<title>Latest test report</title>
<meta http-equiv="refresh" content="0; url=runs/${latestRun.name}/">
<a href="runs/${latestRun.name}/">Latest test report</a>
`;
}

function runsPage(runs: Run[]): string {
  const rows = runs.map(
    (run) => `<tr>
  <td><a href="${run.name}/">${runTitle(run)}</a></td>
  <td>${run.date.slice(0, 16).replace('T', ' ')}</td>
  <td>${run.suite}</td>
  <td>${run.tag}</td>
  <td>${run.result}</td>
  <td>${runDetails(run)}</td>
</tr>`,
  );
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>E2E test reports</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; }
  th, td { padding: 0.5rem 1rem; border-bottom: 1px solid #ccc; text-align: left; }
</style>
<h1>E2E test reports</h1>
<p>The last ${runsToKeep} runs on GitHub and the last local run, newest first. Tests named "known bug" fail on purpose until the app is fixed.</p>
<p>The AI's course outlines are checked separately: <a href="../evals/">LLM eval report</a></p>
<table>
<tr><th>Report</th><th>Date (UTC)</th><th>Suite</th><th>Image tag</th><th>Result</th><th>Details</th></tr>
${rows.join('\n')}
</table>
</html>
`;
}
