import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEgyptianMobile } from '../src/lib/phoneRules.ts';

/**
 * The form refuses a number the office cannot call, before anything is sent.
 */

test('a local Egyptian mobile is accepted', () => {
  for (const phone of ['01012345678', '01112345678', '01212345678', '01512345678', '010 1234 5678', '0100-123-4567']) {
    assert.equal(isValidEgyptianMobile(phone), true, phone);
  }
});

test('the country code is accepted with or without the plus', () => {
  for (const phone of ['+201012345678', '201012345678', '00201012345678', '+20 101 234 5678']) {
    assert.equal(isValidEgyptianMobile(phone), true, phone);
  }
});

test('a number too short to be a mobile is refused', () => {
  for (const phone of ['123', '', '0101234', '010123456789', '0123456789']) {
    assert.equal(isValidEgyptianMobile(phone), false, phone);
  }
});

test('a landline is refused because nobody can WhatsApp it', () => {
  assert.equal(isValidEgyptianMobile('034567890'), false);
});
