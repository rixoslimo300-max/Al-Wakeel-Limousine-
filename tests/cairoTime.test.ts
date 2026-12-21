import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cairoDateInputValue,
  cairoTimeInputValue,
  cairoWallClockToEpoch,
} from '../src/lib/cairoTime.ts';
import {
  getLocalDateInputValue,
  isAtLeastMinutesAfter,
  isAtLeastMinutesFromNow,
} from '../src/lib/bookingEngine.ts';

/**
 * A booking time is a Cairo wall-clock time. The form used to read it in the
 * device's zone, so a customer booking from abroad could have a valid time
 * refused by the server, which measures against Africa/Cairo.
 */

test('Cairo wall-clock times convert with the offset in force that day', () => {
  // Egypt observes daylight saving from late April to late October.
  assert.equal(cairoWallClockToEpoch('2026-07-01', '10:00'), Date.UTC(2026, 6, 1, 7, 0));
  assert.equal(cairoWallClockToEpoch('2026-01-15', '10:00'), Date.UTC(2026, 0, 15, 8, 0));
});

test('an incomplete date or time is refused instead of guessed', () => {
  assert.equal(cairoWallClockToEpoch('', '10:00'), null);
  assert.equal(cairoWallClockToEpoch('2026-07-01', ''), null);
  assert.equal(cairoWallClockToEpoch('01/07/2026', '10:00'), null);
});

test('today is the Cairo date, not the UTC date', () => {
  // 22:30 UTC on 21 December is already the next day in Cairo.
  const lateUtc = new Date(Date.UTC(2026, 11, 21, 22, 30));
  assert.equal(cairoDateInputValue(lateUtc), '2026-12-22');
  assert.equal(getLocalDateInputValue(lateUtc), '2026-12-22');
  assert.equal(cairoTimeInputValue(lateUtc), '00:30');
});

test('the booking notice is measured in Cairo time from any device zone', () => {
  const now = new Date(Date.UTC(2026, 11, 22, 6, 0)); // 08:00 in Cairo
  // 10:00 in Cairo is exactly the two-hour standard notice.
  assert.equal(isAtLeastMinutesFromNow('2026-12-22', '10:00', 120, now), true);
  assert.equal(isAtLeastMinutesFromNow('2026-12-22', '09:59', 120, now), false);
  // A four-hour airport notice from the same instant.
  assert.equal(isAtLeastMinutesFromNow('2026-12-22', '12:00', 240, now), true);
  assert.equal(isAtLeastMinutesFromNow('2026-12-22', '11:59', 240, now), false);
});

test('the return gap is measured between two Cairo times, including across midnight', () => {
  assert.equal(isAtLeastMinutesAfter('2026-12-22', '23:30', '2026-12-23', '01:30', 120), true);
  assert.equal(isAtLeastMinutesAfter('2026-12-22', '23:30', '2026-12-23', '01:29', 120), false);
});
