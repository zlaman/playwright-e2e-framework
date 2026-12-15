import type { Page } from '@playwright/test';

// Does an edit in the course editor and waits until the top bar shows it was saved: "Saving..." → "Last saved ...".
// Edits show on screen before they are saved, so without this a reload could lose them.
// "Last saved" alone proves nothing: it is still there from the previous edit. "Saving..." shows for only ~0.3 s,
// and a locator checks just every 0.5 s after a while, so waitForFunction looks for it on every frame.
export async function editAndWaitForSave(page: Page, edit: () => Promise<void>): Promise<void> {
  const savingIsShown = () => [...document.querySelectorAll('span')].some((span) => span.textContent === 'Saving...');
  await Promise.all([page.waitForFunction(savingIsShown), edit()]);
  await page.getByText(/^Last saved/).waitFor();
}
