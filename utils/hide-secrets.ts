import { env } from '../config/env';

// Replaces the test user's email and password with ***, also as written in URLs (@ → %40), and cuts everything after
// ? or # in web addresses, which can hold tokens.
// For text that ends up in public places: the terminal, the CI log, the report.
export function hideSecrets(text: string): string {
  const safeText = replaceSecrets(text, [env.userPassword, env.userEmail]);
  return safeText.replace(/((?:https?|wss?):\/\/[^\s?#]+)[?#][^\s"']*/g, '$1');
}

export function replaceSecrets(text: string, secrets: string[]): string {
  let safeText = text;
  for (const form of secrets.flatMap(secretForms)) {
    safeText = safeText.replaceAll(form, '***');
  }
  return safeText;
}

// The ways a secret can be written: as it is, and as in URLs (@ → %40)
export function secretForms(secret: string): string[] {
  return [secret, encodeURIComponent(secret)];
}
