import test from 'node:test';
import assert from 'node:assert/strict';
import { countLuggageAr, countPassengersAr } from '../src/lib/arabicCounts.ts';

/**
 * A number followed by a bare plural reads wrong in Arabic. The review and the
 * WhatsApp message both use these, so they say it the way it is said.
 */

test('luggage counts are written the way they are said', () => {
  assert.equal(countLuggageAr(0), 'بدون حقائب');
  assert.equal(countLuggageAr(1), 'حقيبة واحدة');
  assert.equal(countLuggageAr(2), 'حقيبتان');
  assert.equal(countLuggageAr(3), '3 حقائب');
  assert.equal(countLuggageAr(10), '10 حقائب');
});

test('passenger counts are written the way they are said', () => {
  assert.equal(countPassengersAr(1), 'راكب واحد');
  assert.equal(countPassengersAr(2), 'راكبان');
  assert.equal(countPassengersAr(5), '5 ركاب');
});

test('a missing count is a dash, never a wrong number', () => {
  assert.equal(countLuggageAr(null), '—');
  assert.equal(countLuggageAr(undefined), '—');
  assert.equal(countPassengersAr(null), '—');
});
