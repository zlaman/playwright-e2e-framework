// A name no earlier run has used, e.g. "E2E 2026-12-14 14:05:31 - Composting" (time in UTC).
// The prefix marks test data; the time tells when it was made.
export function uniqueName(topic: string): string {
  const time = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return `E2E ${time} - ${topic}`;
}
