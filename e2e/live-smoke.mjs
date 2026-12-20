// Post-deploy smoke for the live site. It only reads: no booking, no customer
// record, no notification and no device registration. The two regressions it
// guards against actually shipped once — a CSP that blocked Google's sign-in
// helper script (auth/internal-error for every customer) and a bundle built
// without the Web Push key.
//
// Issuing a real FCM token is deliberately not part of this run: it would add a
// device registration to the project on every deploy. That check belongs on a
// preview environment.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SITE = process.env.E2E_SITE_URL || 'https://al-wakeel-limousine.pages.dev';
const failures = [];

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${detail ? ` :: ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

const firebaseVersion = String(
  JSON.parse(readFileSync('package.json', 'utf8')).dependencies.firebase || '',
).replace(/^[\^~]/, '');

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
);
const context = await browser.newContext({ viewport: { width: 400, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 400));
});

const documentResponse = await page.goto(SITE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

// 1. The document's real headers allow Google's sign-in helper script.
const headers = documentResponse?.headers() || {};
const csp = headers['content-security-policy'] || '';
check('the live document sends a Content-Security-Policy', csp.length > 0);
check(
  'script-src allows apis.google.com',
  /script-src[^;]*https:\/\/apis\.google\.com/.test(csp),
  csp.match(/script-src[^;]*/)?.[0]?.slice(0, 160) || '',
);
check(
  'frame-src allows the Firebase auth popup',
  /frame-src[^;]*firebaseapp\.com/.test(csp) && /frame-src[^;]*accounts\.google\.com/.test(csp),
);

// 2. The bundle that is actually served carries the Web Push key.
const entry = await page.evaluate(() => {
  const script = document.querySelector('script[type="module"][src*="/assets/"]');
  return script ? script.getAttribute('src') : '';
});
check('the page loads a hashed entry bundle', Boolean(entry), entry || '');
const entrySource = entry ? await (await page.request.get(new URL(entry, SITE).href)).text() : '';
// The key lives in the lazily loaded messaging chunk, not the entry bundle, so
// follow the entry's own asset references and search what the site really serves.
const chunkPaths = [...new Set([entry, ...(entrySource.match(/assets\/[A-Za-z0-9._-]+\.js/g) || [])])].filter(Boolean);
let vapidWhere = '';
for (const chunk of chunkPaths) {
  const source = await (await page.request.get(new URL(chunk, SITE).href)).text();
  if (/BP[A-Za-z0-9_-]{70,}/.test(source)) { vapidWhere = chunk; break; }
}
check('the served bundle inlines a Web Push VAPID key', Boolean(vapidWhere), vapidWhere || `${chunkPaths.length} chunks checked`);

// 3. The messaging worker loads the same Firebase SDK version the app ships.
const worker = await (await page.request.get(`${SITE}/firebase-messaging-sw.js`)).text();
const workerVersions = [...worker.matchAll(/firebasejs\/([0-9]+\.[0-9]+\.[0-9]+)\//g)].map((match) => match[1]);
check('the messaging worker loads a Firebase SDK', workerVersions.length > 0, workerVersions.join(', '));
check(
  `the messaging worker matches the app's Firebase ${firebaseVersion}`,
  workerVersions.length > 0 && workerVersions.every((version) => version === firebaseVersion),
  workerVersions.join(', '),
);

// 4. Signing in still reaches Google, and nothing in the console is broken.
let popupUrl = '';
let popupText = '';
try {
  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 20000 }),
    page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => /دخول/.test(item.textContent || ''));
      if (button) button.click();
    }),
  ]);
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  await popup.waitForTimeout(4000);
  popupUrl = popup.url();
  popupText = await popup.evaluate(() => document.body.innerText).catch(() => '');
  await popup.close().catch(() => {});
} catch (error) {
  popupUrl = `popup-failed: ${String(error).slice(0, 120)}`;
}
check('the Google popup reaches accounts.google.com', popupUrl.startsWith('https://accounts.google.com/'), popupUrl.slice(0, 120));
check('the Google popup renders its sign-in form', /Sign in|تسجيل الدخول|Email or phone|البريد الإلكتروني/.test(popupText));
check(
  'no Content-Security-Policy violation is logged',
  !consoleErrors.some((line) => /Content Security Policy/i.test(line)),
  consoleErrors.filter((line) => /Content Security Policy/i.test(line)).join(' | ').slice(0, 200),
);
check('no auth/internal-error surfaced', !consoleErrors.some((line) => /auth\/internal-error/.test(line)));

await browser.close();

if (failures.length) {
  console.error(`Critical live checks failed: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('Critical live checks passed.');
