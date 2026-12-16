import { gunzipSync, gzipSync, constants } from 'node:zlib';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { unzipSync, zipSync } from 'fflate';
import { replaceForms, secretForms } from './hide-secrets';

// Hides the login and the session in a Playwright HTML report, and checks that nothing was missed.
// A trace is a zip with everything the browser sent and received: pages, requests, cookies.

export type Login = { email: string; password: string };

type NameAndValue = { name: string; value: string };
type Message = { headers: NameAndValue[]; cookies: NameAndValue[] };
type NetworkEntry = { snapshot: { request: Message; response: Message } };

// x-proxy-origin: an ad network sends back the visitor's IP address in it, after a local run that is the developer's own
const secretHeaders = ['cookie', 'set-cookie', 'authorization', 'proxy-authorization', 'x-proxy-origin'];

// Playwright writes down all headers of a `page.request` call, in two ways:
//   in the error when it fails:   "    - cookie: a=b; c=d"
//   in the log inside the trace:  "message":"  cookie: a=b; c=d"
const headerStart = `(- |"  )(${secretHeaders.join('|')}): `;
// In plain text the value ends at the end of the line
const headerInText = new RegExp(`${headerStart}([^\\r\\n]+)`, 'gi');
// In JSON a line break is written as \n and a quote inside the value as \", so it ends at \n or at a quote without \
const headerInJson = new RegExp(`${headerStart}((?:\\\\[^nr]|[^\\r\\n\\\\"])+)`, 'gi');

// Replaces the email, password, cookies and secret headers with *** in every trace. Returns the number of traces.
export function hideSecretsInTraces(reportFolder: string, login: Login): number {
  const traces = listFiles(reportFolder).filter((file) => file.endsWith('.zip'));
  for (const trace of traces) {
    const path = join(reportFolder, trace);
    const files = unzipSync(readFileSync(path));
    for (const [name, data] of Object.entries(files)) {
      files[name] = new Uint8Array(hideInFile(name, Buffer.from(data), login));
    }
    writeFileSync(path, zipSync(files));
  }
  return traces.length;
}

// Returns what is still readable and where, e.g. "data/1a2b.zip > 0-trace.network: email". Never the secret itself.
export function findSecretsInReport(reportFolder: string, login: Login): string[] {
  return listFiles(reportFolder).flatMap((file) => findInFile(file, readFileSync(join(reportFolder, file)), login));
}

function listFiles(folder: string): string[] {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => relative(folder, join(entry.parentPath, entry.name)));
}

function hideInFile(name: string, data: Buffer, login: Login): Buffer {
  if (isGzip(data)) {
    return gzipSync(hideInFile(name, unpackGzip(data), login));
  }
  let text = toText(data);
  if (name.endsWith('.network')) {
    text = hideCookies(text);
  }
  text = text.replace(headerInLogText(text), '$1$2: ***');
  return Buffer.from(replaceForms(text, [login.password, login.email].flatMap(formsInFile)), 'latin1');
}

function headerInLogText(text: string): RegExp {
  return text.startsWith('{') ? headerInJson : headerInText;
}

function findInFile(name: string, data: Buffer, login: Login): string[] {
  if (isGzip(data)) {
    return findInFile(name, unpackGzip(data), login);
  }
  if (name.endsWith('.zip')) {
    return findInZip(name, data, login);
  }
  const text = toText(data);
  const found: string[] = [];
  if (contains(text, login.email)) {
    found.push(`${name}: email`);
  }
  if (contains(text, login.password)) {
    found.push(`${name}: password`);
  }
  if (
    name.endsWith('.network') &&
    networkEntries(text)
      .flatMap(cookiesOf)
      .some((cookie) => cookie.value !== '***')
  ) {
    found.push(`${name}: cookie or secret header`);
  }
  if ([...text.matchAll(headerInLogText(text))].some((match) => match[3] !== '***')) {
    found.push(`${name}: cookie or secret header in a log text`);
  }
  if (name === 'index.html') {
    found.push(...findInZip(name, packedData(text), login));
  }
  return found;
}

function findInZip(name: string, data: Buffer, login: Login): string[] {
  return Object.entries(unzipSync(data)).flatMap(([innerName, innerData]) =>
    findInFile(`${name} > ${innerName}`, Buffer.from(innerData), login),
  );
}

// The report keeps its test results (titles, steps, errors) as a zip inside index.html
function packedData(html: string): Buffer {
  const packed = html.match(/data:application\/zip;base64,([A-Za-z0-9+/=]+)/);
  if (!packed) {
    throw new Error('No packed test results in index.html. Did a new Playwright version change the report format?');
  }
  return Buffer.from(packed[1], 'base64');
}

// A .network file has one request with its response per line, as JSON
function networkEntries(text: string): NetworkEntry[] {
  return text
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as NetworkEntry);
}

// Playwright saves each cookie twice: in the header, and in a list of its own
function cookiesOf(entry: NetworkEntry): NameAndValue[] {
  return [entry.snapshot.request, entry.snapshot.response].flatMap((message) => [
    ...message.headers.filter((header) => secretHeaders.includes(header.name.toLowerCase())),
    ...message.cookies,
  ]);
}

function hideCookies(text: string): string {
  const entries = networkEntries(text);
  for (const cookie of entries.flatMap(cookiesOf)) {
    cookie.value = '***';
  }
  return entries.map((entry) => JSON.stringify(entry)).join('\n');
}

function contains(text: string, secret: string): boolean {
  const lowerCaseText = text.toLowerCase();
  return formsInFile(secret).some((form) => lowerCaseText.includes(form.toLowerCase()));
}

// Some requests are sent compressed (e.g. by analytics tools), so their text isn't readable until unpacked
function isGzip(data: Buffer): boolean {
  return data[0] === 0x1f && data[1] === 0x8b;
}

// Z_SYNC_FLUSH: also accept a body that was cut off when the page closed
function unpackGzip(data: Buffer): Buffer {
  return gunzipSync(data, { finishFlush: constants.Z_SYNC_FLUSH });
}

// Files are read as latin1 (see toText), where a letter like "ä" becomes two characters. The secret must look the same.
function formsInFile(secret: string): string[] {
  return secretForms(secret).map((form) => toText(Buffer.from(form, 'utf8')));
}

// latin1 keeps every byte as one character, so images and videos survive the way to text and back
function toText(data: Buffer): string {
  return data.toString('latin1');
}
