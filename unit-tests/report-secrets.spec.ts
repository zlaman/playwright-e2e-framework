import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { findSecretsInReport, hideSecretsInTraces } from '../utils/report-secrets';

const login = { email: 'jane+test@example.com', password: 'Fake pass/123' };

// Writes a small report like Playwright's: index.html with the packed test results, and one trace
function writeReport(folder: string, traceFiles: Record<string, Uint8Array>, results = '{"title":"T1"}'): void {
  const packedResults = Buffer.from(zipSync({ 'report.json': strToU8(results) })).toString('base64');
  mkdirSync(join(folder, 'data'), { recursive: true });
  writeFileSync(join(folder, 'index.html'), `<template>data:application/zip;base64,${packedResults}</template>`);
  writeFileSync(join(folder, 'data', 'trace.zip'), zipSync(traceFiles));
}

function readTraceFile(folder: string, name: string): Buffer {
  return Buffer.from(unzipSync(readFileSync(join(folder, 'data', 'trace.zip')))[name]);
}

test('hides the email and password, and changes nothing else', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  const image = new Uint8Array([0x89, 0x50, 0x00, 0xff, 0xfe, 0x80]);
  writeReport(folder, { 'page.html': strToU8(`Ü ${login.email} and ${login.password}`), 'image.png': image });

  expect(hideSecretsInTraces(folder, login)).toBe(1);

  expect(readTraceFile(folder, 'page.html').toString()).toBe('Ü *** and ***');
  expect(new Uint8Array(readTraceFile(folder, 'image.png'))).toEqual(image);
  expect(findSecretsInReport(folder, login)).toEqual([]);
});

test('hides the email and password as written in URLs', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  writeReport(folder, { 'body.txt': strToU8('email=jane%2Btest%40example.com&password=Fake%20pass%2F123') });

  hideSecretsInTraces(folder, login);

  expect(readTraceFile(folder, 'body.txt').toString()).toBe('email=***&password=***');
});

test('finds and hides the password as written in submitted forms', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  const formLogin = { email: login.email, password: "Fake pass/123!'()*" };
  writeReport(folder, { 'body.txt': strToU8('password=Fake+pass%2F123%21%27%28%29*&next=1') });
  expect(findSecretsInReport(folder, formLogin)).toEqual(['data/trace.zip > body.txt: password']);

  hideSecretsInTraces(folder, formLogin);

  expect(readTraceFile(folder, 'body.txt').toString()).toBe('password=***&next=1');
});

test('hides the email in upper or lower case', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  writeReport(folder, { 'body.txt': strToU8('JANE+TEST@EXAMPLE.COM, Jane%2btest%40example.com') });

  hideSecretsInTraces(folder, login);

  expect(readTraceFile(folder, 'body.txt').toString()).toBe('***, ***');
});

test('finds and hides a password with special characters, also inside JSON', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  const specialLogin = { email: login.email, password: 'Pä"ss\\wörd' };
  writeReport(folder, {
    'page.html': strToU8(specialLogin.password),
    'body.json': strToU8(JSON.stringify({ password: specialLogin.password })),
  });
  expect(findSecretsInReport(folder, specialLogin)).toEqual([
    'data/trace.zip > page.html: password',
    'data/trace.zip > body.json: password',
  ]);

  hideSecretsInTraces(folder, specialLogin);

  expect(readTraceFile(folder, 'page.html').toString()).toBe('***');
  expect(readTraceFile(folder, 'body.json').toString()).toBe('{"password":"***"}');
});

test('hides secrets in compressed request bodies', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  writeReport(folder, { 'body.txt': gzipSync(`user: ${login.email}`) });
  expect(findSecretsInReport(folder, login)).toEqual(['data/trace.zip > body.txt: email']);

  hideSecretsInTraces(folder, login);

  expect(gunzipSync(readTraceFile(folder, 'body.txt')).toString()).toBe('user: ***');
});

test('hides cookies and secret headers, and keeps the other headers', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  const request = {
    headers: [
      { name: 'Cookie', value: 'session=abc' },
      { name: 'authorization', value: 'Bearer abc' },
      { name: 'accept', value: 'text/html' },
    ],
    cookies: [{ name: 'session', value: 'abc' }],
  };
  const response = {
    headers: [
      { name: 'set-cookie', value: 'session=def' },
      { name: 'X-Proxy-Origin', value: '203.0.113.7; def' },
    ],
    cookies: [{ name: 'session', value: 'def' }],
  };
  const line = JSON.stringify({ type: 'resource-snapshot', snapshot: { request, response } });
  writeReport(folder, { '0-trace.network': strToU8(`${line}\n${line}\n`) });
  expect(findSecretsInReport(folder, login)).toEqual(['data/trace.zip > 0-trace.network: cookie or secret header']);

  hideSecretsInTraces(folder, login);

  const network = readTraceFile(folder, '0-trace.network').toString();
  expect(network).not.toMatch(/abc|def|203/);
  expect(network).toContain('{"name":"accept","value":"text/html"}');
  expect(findSecretsInReport(folder, login)).toEqual([]);
});

test('finds and hides the headers that Playwright writes down for a `page.request` call', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  // Both formats copied from a real trace. A value can contain quotes, which JSON writes as \".
  const error = 'Call log:\n    - accept: */*\n    - cookie: session=abc; id="def"; x=<y\n    - authorization: Digest a="b", c="d"\n';
  const logLine = JSON.stringify({ type: 'log', message: '  cookie: session=abc; id="def"; x=1' });
  writeReport(folder, { 'error.md': strToU8(error), '0-trace.trace': strToU8(logLine) }, JSON.stringify({ error }));
  expect(findSecretsInReport(folder, login)).toEqual([
    'index.html > report.json: cookie or secret header in a log text',
    'data/trace.zip > error.md: cookie or secret header in a log text',
    'data/trace.zip > 0-trace.trace: cookie or secret header in a log text',
  ]);

  hideSecretsInTraces(folder, login);

  expect(readTraceFile(folder, 'error.md').toString()).toBe('Call log:\n    - accept: */*\n    - cookie: ***\n    - authorization: ***\n');
  expect(readTraceFile(folder, '0-trace.trace').toString()).toBe('{"type":"log","message":"  cookie: ***"}');
  // The results in index.html are only checked, not changed: such a report is not published
  expect(findSecretsInReport(folder, login)).toEqual(['index.html > report.json: cookie or secret header in a log text']);
});

test('finds a secret in the results packed inside index.html', ({}, testInfo) => {
  const folder = testInfo.outputDir;
  writeReport(folder, {}, `{"title":"Filling '${login.email.toUpperCase()}'"}`);

  expect(findSecretsInReport(folder, login)).toEqual(['index.html > report.json: email']);
});
