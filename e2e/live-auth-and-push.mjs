// Critical path 1 and 3 against the live site: Google sign-in must reach
// Google's own sign-in page (not fail with auth/internal-error), and this
// device must be able to obtain a Web Push token from the live service worker.
// Both regressions this guards against actually shipped: a CSP that blocked
// apis.google.com, and a build without the VAPID key.
import { readFileSync } from 'node:fs';
// CI installs @playwright/test; a local checkout may only have playwright.
const { chromium } = await import('@playwright/test').catch(() => import('playwright'));

const SITE = process.env.E2E_SITE_URL || 'https://al-wakeel-limousine.pages.dev';
const VAPID = process.env.VITE_FIREBASE_VAPID_KEY || '';
const firebaseConfig = JSON.parse(readFileSync('firebase-applet-config.json', 'utf8'));
const failures = [];

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${detail ? ` :: ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

const context = await chromium.launchPersistentContext('/tmp/e2e-auth-profile', {
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 400, height: 900 },
  permissions: ['notifications'],
});
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 400));
});

await page.goto(SITE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

// 1. The sign-in popup reaches Google instead of dying inside Firebase.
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
check('Google popup reaches accounts.google.com', popupUrl.startsWith('https://accounts.google.com/'), popupUrl.slice(0, 160));
check('Google popup renders its sign-in form', /Sign in|تسجيل الدخول|Email or phone|البريد الإلكتروني/.test(popupText));
check(
  'no Content-Security-Policy violation blocks Google sign-in',
  !consoleErrors.some((line) => /Content Security Policy/i.test(line) && /google/i.test(line)),
  consoleErrors.filter((line) => /Content Security Policy/i.test(line)).join(' | ').slice(0, 200),
);
check('no auth/internal-error surfaced', !consoleErrors.some((line) => /auth\/internal-error/.test(line)));

// 3. This device can still obtain an FCM token from the live worker.
const push = await page.evaluate(async ({ vapidKey, config }) => {
  const out = { token: 0, error: '' };
  try {
    const [appMod, msgMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js'),
    ]);
    const app = appMod.initializeApp(config, `e2e-${Date.now()}`);
    const registration = await navigator.serviceWorker.ready;
    const token = await msgMod.getToken(msgMod.getMessaging(app), {
      vapidKey,
      serviceWorkerRegistration: registration,
    });
    out.token = token ? token.length : 0;
  } catch (error) {
    out.error = `${error?.name}: ${error?.message}`.slice(0, 200);
  }
  return out;
}, {
  vapidKey: VAPID || 'BP3cEqIWhulyGiJhY9V1VqlW8zJ7Fz9BIR_HVNghiQGsYx7vTnzNjYdBiUHmIBJojoiJ9FLqsi0ATfpRpKmng9U',
  config: {
    apiKey: firebaseConfig.apiKey,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId,
  },
});

check('a Web Push token is issued for this device', push.token > 100, push.error || `token length ${push.token}`);

await context.close();

if (failures.length) {
  console.error(`Critical live checks failed: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('Critical live checks passed.');
