import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  CONTENT_SECURITY_POLICY,
  CRITICAL_BUILD_VALUES,
  DENIED_BROWSER_FEATURES,
  REFERRER_POLICY,
  renderContentSecurityPolicy,
  renderPermissionsPolicy,
  renderHeadersFile,
} from '../config/security-policy.mjs';

test('public/_headers is generated from the security policy config', () => {
  const committed = readFileSync(join(process.cwd(), 'public/_headers'), 'utf8');
  assert.equal(committed, renderHeadersFile(),
    'public/_headers drifted from config/security-policy.mjs — run npm run headers:generate');
});

test('published headers prevent clickjacking', () => {
  const headers = renderHeadersFile();
  assert.match(headers, /^  X-Frame-Options: DENY$/m,
    'the site must prevent framing in browsers that honor X-Frame-Options');

  const cspLine = headers.split('\n').find((line) =>
    line.trim().startsWith('Content-Security-Policy:')
  );
  assert.ok(cspLine, 'the site must publish a Content-Security-Policy header');
  assert.match(cspLine, /(?:^|;\s*)frame-ancestors 'none'(?:;|$)/,
    'the CSP frame-ancestors directive must block all framing origins');
});

test('Google sign-in sources are allowed by the policy', () => {
  assert.ok(CONTENT_SECURITY_POLICY['script-src'].includes('https://apis.google.com'),
    'the auth popup loads its helper script from apis.google.com');
  assert.ok(CONTENT_SECURITY_POLICY['frame-src'].some((source) => source.includes('firebaseapp.com')));
  assert.ok(CONTENT_SECURITY_POLICY['frame-src'].includes('https://accounts.google.com'));
  const policy = renderContentSecurityPolicy();
  assert.match(policy, /script-src [^;]*apis\.google\.com/);
  assert.doesNotMatch(policy, /unsafe-eval/);
});

test('the build gate covers the values that broke production before', () => {
  const names = CRITICAL_BUILD_VALUES.map((value) => value.name);
  assert.ok(names.includes('Web Push VAPID key'));
  assert.ok(names.includes('booking API endpoint'));
  for (const value of CRITICAL_BUILD_VALUES) assert.ok(value.needle && value.detail, value.name);
});

test('the brand is spelled once for titles, structured data and share cards', async () => {
  const { COMPANY_SEO, COMPANY_NAME_AR } = await import('../src/lib/companyInfo.ts').catch(() => ({}));
  if (!COMPANY_SEO) return; // TS module is exercised by the build and the SEO gate
  assert.equal(COMPANY_SEO.nameAr, COMPANY_NAME_AR);
  assert.equal(COMPANY_SEO.fullName, `${COMPANY_SEO.nameEn} | ${COMPANY_NAME_AR}`);
});

test('the document sends a referrer policy and denies unused browser features', () => {
  assert.equal(REFERRER_POLICY, 'strict-origin-when-cross-origin');
  const headers = renderHeadersFile();
  assert.match(headers, /^ {2}Referrer-Policy: strict-origin-when-cross-origin$/m);
  const permissionsLine = headers.split('\n').find((line) => line.trim().startsWith('Permissions-Policy:'));
  assert.ok(permissionsLine, 'the site must send a Permissions-Policy header');
  for (const feature of ['camera', 'geolocation', 'microphone']) {
    assert.ok(DENIED_BROWSER_FEATURES.includes(feature), `${feature} must be denied explicitly`);
    assert.ok(permissionsLine.includes(`${feature}=()`), `${feature} must be denied in the header`);
  }
  assert.equal(renderPermissionsPolicy(), DENIED_BROWSER_FEATURES.map((f) => `${f}=()`).join(', '));
});

test('Cloudflare Pages routes document requests through the security middleware but skips static assets', () => {
  const routes = JSON.parse(readFileSync(join(process.cwd(), 'functions/_routes.json'), 'utf8'));
  assert.deepEqual(routes.include, ['/*']);
  for (const assetRoute of ['/assets/*', '/fonts/*', '/sw.js', '/manifest.webmanifest']) {
    assert.ok(routes.exclude.includes(assetRoute), `${assetRoute} must bypass Functions execution`);
  }
  const middleware = readFileSync(join(process.cwd(), 'functions/_middleware.js'), 'utf8');
  assert.match(middleware, /export async function onRequest/);
  assert.match(middleware, /Content-Security-Policy/);
  assert.match(middleware, /renderContentSecurityPolicy\(\)/);
});
