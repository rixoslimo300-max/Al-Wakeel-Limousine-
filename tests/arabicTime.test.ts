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
