import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValidPhoneInput } from '../src/lib/phoneRules.ts';

/**
 * The office takes bookings from international numbers (owner, 18 Dec 2026:
 * «لاني بستقبل الحجوزات من ارقام دوليه»). The transfer form must therefore stop
 * insisting on an Egyptian mobile and agree with the booking worker, which
 * already accepts any 7–16 digit number. Otherwise a customer abroad is turned
 * away on the customer page before anything is sent.
 */

test('a number from any country passes the transfer form rule', () => {
  for (const phone of [
    '+201000053774',
    '+20 100 005 3774',
    '00201000053774',
    '01000053774',
    '+971501234567',
    '+971 50 123 4567',
    '+44 7911 123456',
    '+1 (415) 555-2671',
    '+966 55 123 4567',
  ]) {
    assert.equal(isValidPhoneInput(phone), true, phone);
  }
});

test('a number too short to call is still refused', () => {
  for (const phone of ['', '   ', '123', '123456', '+971 50']) {
    assert.equal(isValidPhoneInput(phone), false, phone);
  }
});

test('a phone carrying letters is refused', () => {
  assert.equal(isValidPhoneInput('01000abc774'), false);
});

test('the customer page validates the phone with the international rule', () => {
  const source = readFileSync(join(process.cwd(), 'src/lib/whatsappBooking.ts'), 'utf8');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(code.includes('!isValidPhoneInput(data.phone)'), 'the customer phone must be checked with isValidPhoneInput');
  assert.ok(!code.includes('isValidEgyptianMobile'), 'an Egyptian-only rule must not come back to the form');
  assert.ok(!source.includes('أدخل رقم موبايل مصري صحيح'), 'the Egyptian-only refusal must not come back');
});
