// Verify discovery files on the deployed origin rather than trusting the
// build output: Pages routing can otherwise fall back to index.html for a
// missing well-known/static file while still returning HTTP 200.
import { request } from '@playwright/test';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const SITE = process.env.E2E_SITE_URL || SITE_ORIGIN;
const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${detail ? ` :: ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

const client = await request.newContext({ timeout: 20000 });
try {
  const llms = await client.get(new URL('/llms.txt', SITE).href);
  const llmsType = (llms.headers()['content-type'] || '').toLowerCase();
  const llmsBody = await llms.text();
  check('llms.txt returns HTTP 200', llms.status() === 200, String(llms.status()));
  check('llms.txt is served as plain text', llmsType.includes('text/plain') || llmsType.includes('text/markdown'), llmsType);
  check('llms.txt contains the official company guide and real site links', /^# Al Wakeel Limousine/m.test(llmsBody) && llmsBody.includes('/destinations/') && !/^<!doctype html>/i.test(llmsBody));

  const ard = await client.get(new URL('/.well-known/ard.json', SITE).href);
  const ardType = (ard.headers()['content-type'] || '').toLowerCase();
  const ardBody = await ard.text();
  let parsed;
  try { parsed = JSON.parse(ardBody); } catch { parsed = null; }
  check('ARD manifest returns HTTP 200', ard.status() === 200, String(ard.status()));
  check('ARD manifest is served as application/json', ardType.includes('application/json'), ardType);
  check('ARD manifest is valid JSON with an entries array and no false HTML artifact', Boolean(parsed && parsed.specVersion === '0.9' && parsed.host?.identifier === SITE + '/' && Array.isArray(parsed.entries) && parsed.entries.every((entry) => entry.type !== 'text/html')));
} finally {
  await client.dispose();
}

if (failures.length) {
  console.error(`Agent discovery checks failed: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('Agent discovery endpoint checks passed.');
