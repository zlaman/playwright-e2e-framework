import { env } from '../config/env';

// Replaces the test user's email and password with ***, also as written in URLs (@ → %40), and cuts everything after
// ? or # in web addresses, which can hold tokens.
// For text that ends up in public places: the terminal, the CI log, the report.
export function hideSecrets(text: string): string {
  let safeText = text;
  for (const secret of [env.userPassword, env.userEmail]) {
    safeText = safeText.replaceAll(secret, '***').replaceAll(encodeURIComponent(secret), '***');
  }
  return safeText.replace(/((?:https?|wss?):\/\/[^\s?#]+)[?#][^\s"']*/g, '$1');
}
