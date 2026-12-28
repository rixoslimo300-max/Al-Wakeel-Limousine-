import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PHONE_DAILY_BOOKING_LIMIT,
  cairoDayKey,
  normalizeBookingPhone,
  readPhoneDailyBookingCount,
  adjustPhoneDailyBooking,
  flagPhoneLimitFallback,
} from '../workers/booking-reminders/worker.js';

/**
 * The owner's rule of 18 December 2026: five bookings a day per phone number.
 * The per-IP and per-account burst limits cannot enforce it, because a fresh
 * anonymous session gets a new account and an attacker can rotate addresses.
 */

const env = { FIREBASE_PROJECT_ID: 'demo-project', FIRESTORE_DATABASE_ID: '(default)' };

function firestoreStub(initialCount) {
  const calls = [];
  let stored = initialCount;
  const fetchStub = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || 'GET' });
    if (options.method === 'PATCH') {
      const body = JSON.parse(options.body);
      stored = Number(body.fields.count.integerValue);
      return { ok: true, status: 200, json: async () => ({}) };
    }
    if (stored === undefined) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ fields: { count: { integerValue: String(stored) } } }) };
  };
  return { calls, fetchStub, get stored() { return stored; } };
}

test('the phone number is normalized so every way of writing it shares one counter', () => {
  assert.equal(normalizeBookingPhone('+20 100 005 3774'), '01000053774');
  assert.equal(normalizeBookingPhone('00201000053774'), '01000053774');
  assert.equal(normalizeBookingPhone('01000053774'), '01000053774');
  assert.equal(normalizeBookingPhone('+44 7700 900123'), '447700900123');
  assert.equal(normalizeBookingPhone(''), '');
});

test('the counter day is the Cairo calendar day', () => {
  assert.equal(cairoDayKey(Date.UTC(2026, 11, 21, 22, 30)), '20261222');
  assert.equal(cairoDayKey(Date.UTC(2026, 11, 21, 20, 0)), '20261221');
});

test('the counter reads what the day has already used', async () => {
  const stub = firestoreStub(3);
  const previous = globalThis.fetch;
  globalThis.fetch = stub.fetchStub;
  try {
    assert.equal(await readPhoneDailyBookingCount(env, 'token', '01000053774', Date.UTC(2026, 11, 21, 12)), 3);
    assert.equal(stub.calls[0].method, 'GET');
    assert.match(stub.calls[0].url, /bookingRateLimits\/phone-[0-9a-f]+$/);
  } finally {
    globalThis.fetch = previous;
  }
});

test('the counter initializes a first-use phone number and increments atomically', async () => {
  const previous = globalThis.fetch;
  const calls = [];
  let stored;
  globalThis.fetch = async (url, options = {}) => {
    const path = String(url);
    const method = options.method || 'GET';
    calls.push({ path, method, body: options.body ? JSON.parse(options.body) : null });
    if (method === 'PATCH' && path.includes('currentDocument.exists=false')) {
      if (stored !== undefined) return {
        ok: false, status: 400,
        text: async () => JSON.stringify({ error: { status: 'FAILED_PRECONDITION', message: 'Document already exists' } }),
        json: async () => ({})
      };
      stored = 0;
      return { ok: true, status: 200, json: async () => ({}) };
    }
    if (method === 'POST' && path.endsWith('/documents:commit')) {
      const delta = Number(calls.at(-1).body.writes[0].transform.fieldTransforms[0].increment.integerValue);
      stored = (stored || 0) + delta;
      return { ok: true, status: 200, json: async () => ({ writeResults: [{ transformResults: [{ integerValue: String(stored) }] }] }) };
    }
    return { ok: false, status: 500, json: async () => ({}) };
  };
  try {
    assert.equal(await adjustPhoneDailyBooking(env, 'token', '01000053774', 1, Date.UTC(2026, 11, 21, 12)), 1);
    assert.equal(await adjustPhoneDailyBooking(env, 'token', '01000053774', 1, Date.UTC(2026, 11, 21, 12)), 2);
    assert.equal(stored, 2);
    assert.equal(calls.filter((x) => x.method === 'PATCH').length, 2);
    assert.equal(calls.filter((x) => x.method === 'POST').length, 2);
    assert.ok(calls.filter((x) => x.method === 'PATCH').every((x) => x.path.includes('bookingRateLimits/phone-')));
    assert.ok(calls.filter((x) => x.method === 'POST').every((x) =>
      x.path.endsWith('/documents:commit') &&
      x.body.writes[0].transform.document.includes('bookingRateLimits/phone-')
    ));
    assert.equal(calls[0].body.fields.count.integerValue, '0');
    assert.equal(calls[2].path.includes('currentDocument.exists=false'), true);
  } finally {
    globalThis.fetch = previous;
  }
});

test('an ambiguous Firestore write is verified before its reserved phone slot is released', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const start = worker.indexOf('let created;');
  const end = worker.indexOf('if (created.status === 409)', start);
  const persistence = worker.slice(start, end);
  assert.match(persistence, /firestore\(env, token, documentPath\)/);
  assert.match(persistence, /booking_persistence_uncertain/);
  assert.ok(persistence.indexOf('retry.status === 200') < persistence.indexOf('await releaseSlot()'));
  assert.match(persistence, /saved\.submissionFingerprint === submissionFingerprint/);
});

test('the booking endpoint reserves a slot before saving the sixth booking can happen', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.equal(PHONE_DAILY_BOOKING_LIMIT, 5);
  assert.match(worker, /reserved > PHONE_DAILY_BOOKING_LIMIT/);
  assert.ok(worker.indexOf('record.customerPhone, 1)') < worker.indexOf('created = await firestore(env, token, createPath'));
});

test('the form shows a readable message for the phone limit', () => {
  const api = readFileSync(join(process.cwd(), 'src/lib/bookingApi.ts'), 'utf8');
  assert.match(api, /booking_rate_limited_phone/);
  assert.match(api, /من طلبات الحجز اليوم/);
});

test('a booking accepted while the counter is down is flagged without storing the full number', async () => {
  const calls = [];
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ path: String(url), method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null });
    return { ok: true, status: 200, json: async () => ({}) };
  };
  try {
    await flagPhoneLimitFallback(env, 'token', 'booking-flag', '+20 100 005 3774', 4);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'PATCH');
    assert.match(calls[0].path, /documents\/bookingLimitFallbacks\/booking-flag$/);
    assert.equal(calls[0].body.fields.phoneLast4.stringValue, '3774');
    assert.equal(calls[0].body.fields.observedCount.integerValue, '4');
    assert.ok(!JSON.stringify(calls[0].body).includes('01000053774'));
  } finally {
    globalThis.fetch = previous;
  }
});

test('a failed fallback flag never fails the booking', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('network down'); };
  try {
    await flagPhoneLimitFallback(env, 'token', 'booking-flag-2', '01000053774', null);
  } finally {
    globalThis.fetch = previous;
  }
});

test('the counter being down never refuses a booking', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  // The per-IP/account burst limiter may still refuse with 503; the phone counter
  // path inside the booking endpoint must not.
  const submit = worker.slice(worker.indexOf('async function submitServerAuthoritativeBooking'));
  assert.ok(submit.length > 0);
  assert.ok(!submit.includes('booking_rate_limit_unavailable'));
  assert.match(worker, /using the non-atomic fallback/);
  assert.match(worker, /observed !== null && observed >= PHONE_DAILY_BOOKING_LIMIT/);
  assert.ok(worker.indexOf('flagPhoneLimitFallback(env, token, bookingId') > 0);
});
