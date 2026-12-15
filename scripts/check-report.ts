// Fails when playwright-report/ still holds the login or a cookie, so the report is never published with them.
import { env } from '../config/env';
import { findSecretsInReport } from '../utils/report-secrets';

const found = findSecretsInReport('playwright-report', { email: env.userEmail, password: env.userPassword });
if (found.length > 0) {
  console.error(`The report still holds secrets, don't publish it:\n${found.join('\n')}`);
  process.exit(1);
}
console.log('No secrets found in the report.');
