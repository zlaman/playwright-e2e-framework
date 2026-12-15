// Adds playwright-report/ to the GitHub Pages site in site/ (a checkout of the gh-pages branch). Used by e2e.yml:
//   tsx scripts/build-pages-site.ts --name 12-1 --suite smoke --tag main --result success --url https://...
import { parseArgs } from 'node:util';
import { addRunToSite } from '../utils/pages-site';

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

const date = new Date().toISOString().slice(0, 16).replace('T', ' ');
addRunToSite('site', 'playwright-report', { ...values, date });
console.log(`Report ${values.name} added to the site.`);
