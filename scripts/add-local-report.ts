// Cleans and checks the report of a local run, then adds it to the GitHub Pages site in site/ (see README.md):
//   npm run report:add-local -- --suite regression --result failure
// Stops before it copies anything when a secret is left. It doesn't push: a person looks at the site first.
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { env } from '../config/env';
import { addRunToSite } from '../utils/pages-site';
import { findSecretsInReport, hideSecretsInTraces } from '../utils/report-secrets';

const { values } = parseArgs({
  options: {
    suite: { type: 'string', default: 'regression' },
    result: { type: 'string', default: '' },
  },
});
if (values.result !== 'success' && values.result !== 'failure') {
  throw new Error('--result is missing: use --result success or --result failure');
}

// Without its own .git folder, the git commands that publish the site would run in the project's repository
if (!existsSync('site/.git')) {
  throw new Error('site/ is not a clone of the gh-pages branch: clone it first (see "Known limit" in README.md)');
}

const login = { email: env.userEmail, password: env.userPassword };
hideSecretsInTraces('playwright-report', login);
const found = findSecretsInReport('playwright-report', login);
if (found.length > 0) {
  console.error(`The report still holds secrets, so it was not added to the site:\n${found.join('\n')}`);
  process.exit(1);
}

const date = new Date().toISOString();
const name = `local-${date.slice(0, 10)}`;
addRunToSite('site', 'playwright-report', { ...values, name, date, tag: '-', url: '' });
console.log(`Report ${name} is clean and added to the site.`);
