import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PHONE_DAILY_BOOKING_LIMIT,
  cairoDayKey,
  normalizeBookingPhone,
  readPhoneDailyBookingCount,
  recordPhoneDailyBooking,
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

test('a saved booking raises the count, and an unused number starts at one', async () => {
  const used = firestoreStub(4);
  const fresh = firestoreStub(undefined);
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = used.fetchStub;
    assert.equal(await recordPhoneDailyBooking(env, 'token', '01000053774', Date.UTC(2026, 11, 21, 12)), 5);
    globalThis.fetch = fresh.fetchStub;
    assert.equal(await recordPhoneDailyBooking(env, 'token', '01000053774', Date.UTC(2026, 11, 21, 12)), 1);
  } finally {
    globalThis.fetch = previous;
  }
});

test('the booking endpoint refuses the sixth booking of the day for one number', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.equal(PHONE_DAILY_BOOKING_LIMIT, 5);
  assert.match(worker, /phoneBookingsToday >= PHONE_DAILY_BOOKING_LIMIT/);
  assert.match(worker, /booking_rate_limited_phone/);
  // The counter is written only after the booking document exists.
  const counterIndex = worker.indexOf('await recordPhoneDailyBooking(env, token, record.customerPhone)');
  const createIndex = worker.indexOf('documents/bookings?documentId=');
  assert.ok(createIndex > 0 && counterIndex > createIndex, 'the counter must follow the saved booking');
  // A counter outage must not block a booking that was already saved.
  assert.match(worker, /Phone booking counter could not be recorded/);
});

test('the form shows a readable message for the phone limit', () => {
  const api = readFileSync(join(process.cwd(), 'src/lib/bookingApi.ts'), 'utf8');
  assert.match(api, /booking_rate_limited_phone/);
  assert.match(api, /من طلبات الحجز اليوم/);
});
