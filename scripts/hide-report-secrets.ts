// Hides the login and the cookies in the traces of playwright-report/. Run it before check-report.ts.
import { env } from '../config/env';
import { hideSecretsInTraces } from '../utils/report-secrets';

const traces = hideSecretsInTraces('playwright-report', { email: env.userEmail, password: env.userPassword });
console.log(`Secrets hidden in ${traces} trace(s).`);
