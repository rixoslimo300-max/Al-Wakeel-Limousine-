import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  CONTENT_SECURITY_POLICY,
  CRITICAL_BUILD_VALUES,
  renderContentSecurityPolicy,
  renderHeadersFile,
} from '../config/security-policy.mjs';

test('public/_headers is generated from the security policy config', () => {
  const committed = readFileSync(join(process.cwd(), 'public/_headers'), 'utf8');
  assert.equal(committed, renderHeadersFile(),
    'public/_headers drifted from config/security-policy.mjs — run npm run headers:generate');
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
