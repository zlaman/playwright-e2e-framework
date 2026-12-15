import type { BrowserContext } from '@playwright/test';
import { hideSecrets } from './hide-secrets';

// Collects what the browser console shows, in all pages and iframes of the context, plus uncaught errors and the
// app's red messages. One entry each, e.g. "14:05:31 [error] Failed to load resource: ... – https://example.com/app.js".
// Call it before the context opens a page.
export async function collectConsole(context: BrowserContext, lines: string[]): Promise<void> {
  context.on('console', (message) => {
    lines.push(consoleLine(message.type(), `${message.text()} – ${message.location().url}`));
  });
  context.on('weberror', (webError) => {
    lines.push(consoleLine('uncaught error', webError.error().message));
  });
  await context.addInitScript(logRedMessages);
}

// Runs inside every page. The app doesn't log its red messages, and they disappear within seconds. It does announce
// them to screen readers as "Error: ..." (role="status"), so this prints each new one to the console.
function logRedMessages(): void {
  let shown: string[] = [];
  const check = () => {
    const statusTexts = [...document.querySelectorAll('[role="status"]')].map((status) => status.textContent ?? '');
    const errors = statusTexts.filter((text) => text.startsWith('Error'));
    for (const error of errors) {
      if (!shown.includes(error)) {
        console.error(`RED MESSAGE: ${error}`);
      }
    }
    shown = errors;
  };
  new MutationObserver(check).observe(document, { childList: true, subtree: true, characterData: true });
}

// The report is public: hide the login, and cut everything after ? or # in web addresses, which can hold tokens
function consoleLine(type: string, text: string): string {
  const time = new Date().toISOString().slice(11, 19);
  const withoutUrlParameters = text.replace(/((?:https?|wss?):\/\/[^\s?#]+)[?#][^\s"']*/g, '$1');
  return hideSecrets(`${time} [${type}] ${withoutUrlParameters}`);
}
