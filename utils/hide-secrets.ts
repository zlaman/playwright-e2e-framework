import { env } from '../config/env';

// Replaces the test user's email and password with ***, also as written in URLs (@ → %40), and cuts everything after
// ? or # in web addresses, which can hold tokens.
// For text that ends up in public places: the terminal, the CI log, the report.
export function hideSecrets(text: string): string {
  const safeText = replaceForms(text, [env.userPassword, env.userEmail].flatMap(secretForms));
  return safeText.replace(/((?:https?|wss?):\/\/[^\s?#]+)[?#][^\s"']*/g, '$1');
}

// The ways a secret can be written: as it is, as in URLs (space → %20), as in submitted forms (space → +, ! → %21),
// and as in JSON (" → \")
export function secretForms(secret: string): string[] {
  const formEncoded = new URLSearchParams({ key: secret }).toString().replace('key=', '');
  return [secret, encodeURIComponent(secret), formEncoded, JSON.stringify(secret).slice(1, -1)];
}

// Ignores upper and lower case, because apps often change an email to lower case
export function replaceForms(text: string, forms: string[]): string {
  let safeText = text;
  for (const form of forms) {
    // Characters with a meaning in a regular expression (e.g. the dot) get a backslash, so they match only themselves
    const escapedForm = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    safeText = safeText.replace(new RegExp(escapedForm, 'gi'), '***');
  }
  return safeText;
}
