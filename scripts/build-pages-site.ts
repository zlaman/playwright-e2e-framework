// Adds playwright-report/ to the GitHub Pages site in site/ (a checkout of the gh-pages branch). Used by e2e.yml:
//   node scripts/build-pages-site.ts --name 12-1 --suite smoke --tag main --result success --url https://...
// Uses only Node's own modules, so the job that may write to the repository runs no npm packages. That is also why the
// import below ends with .ts: plain `node` needs the full file name.
import { parseArgs } from 'node:util';
import { addRunToSite } from '../utils/pages-site.ts';

const { values } = parseArgs({
  options: {
    name: { type: 'string', default: '' },
    suite: { type: 'string', default: '' },
    tag: { type: 'string', default: '' },
    result: { type: 'string', default: '' },
    url: { type: 'string', default: '' },
  },
});
if (!values.name) {
  throw new Error('--name is missing, e.g. --name 12-1');
}

addRunToSite('site', 'playwright-report', { ...values, date: new Date().toISOString() });
console.log(`Report ${values.name} added to the site.`);
