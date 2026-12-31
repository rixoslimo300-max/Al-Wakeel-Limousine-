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
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const SITE = process.env.E2E_SITE_URL || SITE_ORIGIN;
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

// 0. The destination guide, its social image, canonical URL, sitemap entry,
// and legacy-path redirect are part of the public release contract.
const alameinPath = '/destinations/alexandria-alamein-airport/';
const alameinResponse = await page.request.get(new URL(alameinPath, SITE).href);
const alameinHtml = await alameinResponse.text();
check('the live DBB destination guide responds with HTTP 200', alameinResponse.status() === 200, String(alameinResponse.status()));
check(
  'the live DBB guide exposes the airport name and IATA code',
  /مطار العلمين الدولي/.test(alameinHtml) && /\bDBB\b/.test(alameinHtml),
);
check(
  'the live DBB guide has its own canonical URL',
  /<link\s+rel=["']canonical["']\s+href=["'][^"']*\/destinations\/alexandria-alamein-airport\/["']/i.test(alameinHtml),
);
check(
  'the live DBB guide uses its dedicated social preview image',
  /og\/destination-alexandria-alamein-airport\.png/.test(alameinHtml),
);
const alameinImageResponse = await page.request.get(
  new URL('/og/destination-alexandria-alamein-airport.png', SITE).href,
);
check('the DBB social preview image is served', alameinImageResponse.status() === 200, String(alameinImageResponse.status()));

const legacyAlameinResponse = await page.request.get(new URL('/el-alamein-airport/', SITE).href, { maxRedirects: 0 });
const legacyLocation = legacyAlameinResponse.headers()['location'] || '';
check(
  'the legacy Alamein URL permanently redirects to the canonical guide',
  legacyAlameinResponse.status() === 301 && new URL(legacyLocation, SITE).pathname === alameinPath,
  legacyLocation,
);
const sitemapResponse = await page.request.get(new URL('/sitemap.xml', SITE).href);
const sitemapText = await sitemapResponse.text();
check(
  'the sitemap includes the DBB guide and excludes its retired legacy URL',
  sitemapResponse.status() === 200 &&
    sitemapText.includes('/destinations/alexandria-alamein-airport/') &&
    !sitemapText.includes('/el-alamein-airport/'),
);


// 1. The document's real headers allow Google's sign-in helper script.
const headers = documentResponse?.headers() || {};
const csp = headers['content-security-policy'] || '';
check('the live document sends a Content-Security-Policy', csp.length > 0);
check(
  'the live document prevents framing with X-Frame-Options',
  (headers['x-frame-options'] || '').trim().toLowerCase() === 'deny',
  headers['x-frame-options'] || 'header missing',
);
check(
  'the live CSP prevents framing with frame-ancestors none',
  /(?:^|[;,]\s*)frame-ancestors\s+'none'(?:[;,]|$)/i.test(csp),
  csp.match(/(?:^|[;,])\s*frame-ancestors\s+[^;,]*/i)?.[0]?.trim() || ('directive missing; received CSP: ' + (csp || '(empty)')),
);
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
// The account control is intentionally hidden from the 400px mobile header;
// exercise the customer sign-in action on its real /profile route instead.
await page.goto(new URL('/profile', SITE).href, { waitUntil: 'load' });
const loginButton = page.getByRole('button', { name: /الدخول باستخدام Google/ });
let popupUrl = '';
let popupText = '';
try {
  await loginButton.waitFor({ state: 'visible', timeout: 10000 });
  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 20000 }),
    loginButton.click(),
  ]);
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  await popup.waitForTimeout(4000);
  popupUrl = popup.url();
  popupText = await popup.evaluate(() => document.body.innerText).catch(() => '');
  await popup.close().catch(() => {});
} catch (error) {
  popupUrl = `popup-failed: ${String(error).slice(0, 160)}`;
}
check('the Google popup reaches accounts.google.com', popupUrl.startsWith('https://accounts.google.com/'), popupUrl.slice(0, 160));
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
