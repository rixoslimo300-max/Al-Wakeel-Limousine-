import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeCustomerRecipients } from '../src/lib/customerRecipients';
import type { Booking } from '../src/types';

const booking = (customerId: string, customerName: string, customerPhone: string, createdAt: string) => ({
  customerId, customerName, customerPhone, customerEmail: '', createdAt,
} as Booking);

test('merges profiles and booking history by UID without duplicate recipients', () => {
  const recipients = mergeCustomerRecipients(
    [{ id: 'profile-1', displayName: 'عميل مسجل', phone: '01000000000', source: 'profile' }],
    [
      booking('profile-1', 'اسم قديم', '01111111111', '2026-10-01T10:00:00.000Z'),
      booking('booking-only', 'عميل من حجز', '01222222222', '2026-11-01T10:00:00.000Z'),
      booking('booking-only', 'اسم أحدث', '01333333333', '2026-12-01T10:00:00.000Z'),
    ],
  );

  assert.equal(recipients.length, 2);
  const profile = recipients.find((item) => item.id === 'profile-1');
  assert.equal(profile?.displayName, 'عميل مسجل');
  assert.equal(profile?.phone, '01000000000');
  assert.equal(profile?.source, 'profile');

  const historical = recipients.find((item) => item.id === 'booking-only');
  assert.equal(historical?.displayName, 'اسم أحدث');
  assert.equal(historical?.phone, '01333333333');
  assert.equal(historical?.source, 'booking');
});

test('fills missing profile fields from the latest booking without replacing profile identity', () => {
  const recipients = mergeCustomerRecipients(
    [{ id: 'profile-2', displayName: 'حساب محفوظ', phone: '', email: '', source: 'profile' }],
    [
      booking('profile-2', 'اسم أحدث', '01012345678', '2026-12-01T10:00:00.000Z'),
      booking('profile-2', 'اسم أقدم', '01000000000', '2026-11-01T10:00:00.000Z'),
    ],
  );

  assert.equal(recipients.length, 1);
  assert.equal(recipients[0].displayName, 'حساب محفوظ');
  assert.equal(recipients[0].phone, '01012345678');
  assert.equal(recipients[0].source, 'profile');
});

test('ignores booking rows without customer IDs and returns stable Arabic name order', () => {
  const recipients = mergeCustomerRecipients([], [
    booking('', 'بدون UID', '01000000000', '2026-12-01T10:00:00.000Z'),
    booking('uid-z', 'محمد', '01000000001', '2026-12-01T10:00:00.000Z'),
    booking('uid-a', 'أحمد', '01000000002', '2026-12-01T10:00:00.000Z'),
  ]);

  assert.deepEqual(recipients.map((item) => item.id), ['uid-a', 'uid-z']);
});

test('legacy customer backfill never copies an email without live Firebase Auth verification', () => {
  const migration = readFileSync(join(process.cwd(), 'scripts/migrate-customer-directory.mjs'), 'utf8');
  assert.match(migration, /Legacy customer documents do not prove the current Firebase Auth/);
  assert.doesNotMatch(migration, /projection\.email\s*=/);
  assert.doesNotMatch(migration, /const email\s*=\s*String\(string\('email'\)/);
});
