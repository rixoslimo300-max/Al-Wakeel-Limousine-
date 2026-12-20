import test from 'node:test';
import assert from 'node:assert/strict';
import { QUARTER_HOUR_MINUTES, snapMinuteToQuarter } from '../src/lib/quarterHour.ts';

/**
 * The Arabic time control offers quarter hours only. A stored value that is
 * not on a quarter is snapped when the control loads, so what the customer
 * sees is always a choice the control still offers.
 */

test('the control offers only the four quarter hours', () => {
  assert.deepEqual([...QUARTER_HOUR_MINUTES], ['00', '15', '30', '45']);
});

test('a minute already on a quarter is left alone', () => {
  for (const minute of ['00', '15', '30', '45']) {
    assert.equal(snapMinuteToQuarter(minute), minute);
  }
});

test('a minute off the quarter snaps to the nearest one', () => {
  assert.equal(snapMinuteToQuarter('07'), '00');
  assert.equal(snapMinuteToQuarter('08'), '15');
  assert.equal(snapMinuteToQuarter('22'), '15');
  assert.equal(snapMinuteToQuarter('23'), '30');
  assert.equal(snapMinuteToQuarter('41'), '45');
});

test('the snap never rolls the booking into the next hour', () => {
  assert.equal(snapMinuteToQuarter('53'), '45');
  assert.equal(snapMinuteToQuarter('59'), '45');
});

test('an empty or malformed minute is not invented', () => {
  assert.equal(snapMinuteToQuarter(''), '');
  assert.equal(snapMinuteToQuarter('7'), '7');
});
test('a stored time reads in Arabic words and never prints AM or PM', async () => {
  const { formatReadableTime } = await import('../src/lib/readableTime.ts');
  assert.equal(formatReadableTime('10:30'), '10:30 صباحاً');
  assert.equal(formatReadableTime('18:45'), '6:45 مساءً');
  assert.equal(formatReadableTime('00:15'), '12:15 صباحاً');
  assert.equal(formatReadableTime('12:00'), '12:00 مساءً');
  assert.equal(formatReadableTime('09:00'), '9:00 صباحاً');
  for (const value of ['10:30', '18:45', '00:15', '12:00', '09:00']) {
    const text = formatReadableTime(value);
    assert.ok(!/AM|PM/i.test(text), `${value} must never print AM or PM: ${text}`);
    assert.match(text, /(صباحاً|مساءً)$/);
  }
});
