import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { addRunToSite, type Run } from '../utils/pages-site';

function publish(folder: string, name: string, hour = 10, reportText = `report ${name}`): void {
  const report = join(folder, 'report');
  mkdirSync(report, { recursive: true });
  writeFileSync(join(report, 'index.html'), reportText);
  const date = new Date(Date.UTC(2026, 11, 15, hour)).toISOString();
  const url = name.startsWith('local') ? '' : '#';
  const run: Run = { name, date, suite: 'smoke', tag: 'main', result: 'success', url };
  addRunToSite(join(folder, 'site'), report, run);
}

function readSiteFile(folder: string, path: string): string {
  return readFileSync(join(folder, 'site', path), 'utf8');
}

test('adds the first report, lists it and opens it from the start page', ({}, testInfo) => {
  const folder = testInfo.outputDir;

  publish(folder, '1-1');

  expect(readSiteFile(folder, 'runs/1-1/index.html')).toBe('report 1-1');
  expect(readSiteFile(folder, 'runs/index.html')).toContain('href="1-1/"');
  expect(readSiteFile(folder, 'runs/index.html')).toContain('<td>2026-12-15 10:00</td>');
  expect(readSiteFile(folder, 'index.html')).toContain('url=runs/1-1/"');
});

test('keeps the 5 runs published last, also a re-run of an old one', ({}, testInfo) => {
  const folder = testInfo.outputDir;

  publish(folder, '7-1', 10);
  publish(folder, '8-1', 11);
  publish(folder, '9-1', 12);
  publish(folder, '10-1', 13);
  publish(folder, '11-1', 14);
  publish(folder, '4-2', 15);

  expect(existsSync(join(folder, 'site', 'runs', '7-1'))).toBe(false);
  const listed = readSiteFile(folder, 'runs/index.html').match(/(?<=href=")[\d-]+(?=\/")/g);
  expect(listed).toEqual(['4-2', '11-1', '10-1', '9-1', '8-1']);
  expect(readSiteFile(folder, 'index.html')).toContain('url=runs/4-2/"');
});

test('names the runs as GitHub does, with the attempt only for a re-run', ({}, testInfo) => {
  const folder = testInfo.outputDir;

  publish(folder, '4-1');
  publish(folder, '4-2');

  const list = readSiteFile(folder, 'runs/index.html');
  expect(list).toContain('<a href="4-1/">Run #4</a>');
  expect(list).toContain('<a href="4-2/">Run #4, attempt 2</a>');
});

test('shows the last local run without a run number, and keeps it after 5 newer runs on GitHub', ({}, testInfo) => {
  const folder = testInfo.outputDir;

  publish(folder, 'local-2026-12-13', 8);
  publish(folder, 'local-2026-12-14', 9);
  publish(folder, '1-1', 10);
  publish(folder, '2-1', 11);
  publish(folder, '3-1', 12);
  publish(folder, '4-1', 13);
  publish(folder, '5-1', 14);
  publish(folder, '6-1', 15);

  const list = readSiteFile(folder, 'runs/index.html');
  const listed = list.match(/(?<=href=")[\w-]+(?=\/")/g);
  expect(listed).toEqual(['6-1', '5-1', '4-1', '3-1', '2-1', 'local-2026-12-14']);
  expect(list).toContain('<a href="local-2026-12-14/">Local run</a>');
  expect(list).toContain("<td>Run on a developer's computer</td>");
});

test('publishing the same run again replaces its report', ({}, testInfo) => {
  const folder = testInfo.outputDir;

  publish(folder, '1-1', 10, 'old');
  publish(folder, '1-1', 11, 'new');

  expect(readSiteFile(folder, 'runs/1-1/index.html')).toBe('new');
  expect(readdirSync(join(folder, 'site', 'runs')).sort()).toEqual(['1-1', 'index.html']);
});

// evals.yml puts the report of the LLM eval in evals/ on the same site
test('keeps the report of the LLM eval and links to it', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  mkdirSync(join(folder, 'site', 'evals'), { recursive: true });
  writeFileSync(join(folder, 'site', 'evals', 'index.html'), 'eval report');

  publish(folder, '1-1');

  expect(readSiteFile(folder, 'evals/index.html')).toBe('eval report');
  expect(readSiteFile(folder, 'runs/index.html')).toContain('href="../evals/"');
});

// The publish job has no npm packages, so the script must run with plain `node` (see e2e.yml)
test('the script runs with plain Node', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  mkdirSync(join(folder, 'playwright-report'), { recursive: true });
  mkdirSync(join(folder, 'site'));
  writeFileSync(join(folder, 'playwright-report', 'index.html'), 'report 1-1');

  const script = resolve('scripts/build-pages-site.ts');
  execFileSync('node', [script, '--name', '1-1', '--suite', 'smoke', '--tag', 'main'], { cwd: folder });

  expect(readSiteFile(folder, 'runs/1-1/index.html')).toBe('report 1-1');
  expect(readSiteFile(folder, 'runs/index.html')).toContain('<td>smoke</td>');
});
