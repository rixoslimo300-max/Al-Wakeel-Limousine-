import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  detectInAppBrowser,
  describeGoogleAuthFailure,
  inAppBrowserMessage,
  shouldRetryWithRedirect,
} from '../src/lib/authBrowser';

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36';

test('recognises the embedded browsers that cannot complete Google sign-in', () => {
  assert.equal(detectInAppBrowser(ANDROID_CHROME).inApp, false);
  for (const userAgent of [
    'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 [FBAN/EMA;FBAV/400.0.0.1;]',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Instagram 320.0.0',
    'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 WhatsApp/2.24.1',
    'Mozilla/5.0 (Linux; Android 11; SM-G991B; wv) AppleWebKit/537.36 Version/4.0 Chrome/90 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 TikTok 30.1.0',
  ]) {
    assert.equal(detectInAppBrowser(userAgent).inApp, true, userAgent);
  }
});

test('the in-app message tells the customer how to continue in a real browser', () => {
  const message = inAppBrowserMessage('واتساب');
  assert.match(message, /واتساب/);
  assert.match(message, /كروم/);
  assert.doesNotMatch(message, /internal-error|Firebase/i);
});

test('a blocked or broken popup falls back to a redirect, other failures do not', () => {
  for (const code of ['auth/popup-blocked', 'auth/internal-error', 'auth/operation-not-supported-in-this-environment']) {
    assert.equal(shouldRetryWithRedirect(code), true, code);
  }
  for (const code of ['auth/unauthorized-domain', 'auth/credential-already-in-use', 'auth/too-many-requests']) {
    assert.equal(shouldRetryWithRedirect(code), false, code);
  }
});

test('every Google failure reaches the customer in Arabic without a raw Firebase code', () => {
  const codes = [
    'auth/internal-error',
    'auth/popup-blocked',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/unauthorized-domain',
    'auth/network-request-failed',
    'auth/too-many-requests',
    'auth/operation-not-allowed',
    'auth/in-app-browser',
    'auth/something-new',
  ];
  for (const code of codes) {
    const message = describeGoogleAuthFailure(Object.assign(new Error('Firebase: Error (' + code + ').'), { code }));
    assert.ok(message.length > 10, code);
    assert.doesNotMatch(message, /auth\/|internal-error|Firebase/i, code);
    assert.match(message, /[\u0600-\u06FF]/, code);
  }
  assert.match(describeGoogleAuthFailure({ code: 'auth/internal-error' }), /كروم/);
});

test('sign-in paths guard embedded browsers and keep a redirect fallback', () => {
  const googleAuth = readFileSync(join(process.cwd(), 'src/lib/googleAuth.ts'), 'utf8');
  assert.match(googleAuth, /guardInAppBrowser\(\)/);
  assert.match(googleAuth, /signInWithRedirect\(auth, googleProvider\)/);
  assert.match(googleAuth, /getRedirectResult\(auth\)/);
  assert.match(googleAuth, /shouldRetryWithRedirect\(code\)/);
  assert.match(googleAuth, /bookingFormOpen\(\)/);
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(app, /completeGoogleRedirect\(\)/);
});

test('no screen prints a raw Firebase auth code to the customer', () => {
  for (const file of ['src/components/Navbar.tsx', 'src/components/CustomerProfilePage.tsx']) {
    const source = readFileSync(join(process.cwd(), file), 'utf8');
    assert.doesNotMatch(source, /رمز الخطأ/, file);
    assert.match(source, /describeGoogleAuthFailure\(error\)/, file);
  }
});
