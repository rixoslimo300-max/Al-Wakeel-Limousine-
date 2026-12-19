import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKING_WORKER_STALE_AFTER_MINUTES,
  describeBookingWorkerScan,
  describeBookingWorkerScanAr,
} from '../src/lib/workerHealth.ts';

/**
 * The reminders worker runs every minute. These tests pin the rule the admin
 * banner uses to decide it has stopped, so the banner cannot cry wolf or stay
 * quiet through a real outage.
 */

const NOW = Date.parse('2026-12-19T15:00:00.000Z');
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

test('a run inside the threshold is not stale', () => {
  const state = describeBookingWorkerScan(minutesAgo(1), NOW);
  assert.equal(state.stale, false);
  assert.equal(state.ageMinutes, 1);
});

test('a run older than the threshold is stale', () => {
  const state = describeBookingWorkerScan(minutesAgo(BOOKING_WORKER_STALE_AFTER_MINUTES + 1), NOW);
  assert.equal(state.stale, true);
  assert.equal(state.ageMinutes, BOOKING_WORKER_STALE_AFTER_MINUTES + 1);
});

test('the threshold itself is not yet stale', () => {
  assert.equal(describeBookingWorkerScan(minutesAgo(BOOKING_WORKER_STALE_AFTER_MINUTES), NOW).stale, false);
});

test('a missing or unreadable stamp counts as stale, never as healthy', () => {
  for (const value of [null, undefined, '', 'not-a-date']) {
    const state = describeBookingWorkerScan(value, NOW);
    assert.equal(state.stale, true);
    assert.equal(state.lastRunAt, null);
    assert.equal(state.ageMinutes, null);
    assert.match(describeBookingWorkerScanAr(state), /لم يسجل أي تشغيل ناجح/);
  }
});

test('the banner sentence names the last run and how old it is', () => {
  const state = describeBookingWorkerScan(minutesAgo(42), NOW);
  const sentence = describeBookingWorkerScanAr(state);
  assert.match(sentence, /قبل 42 دقيقة/);
  assert.match(sentence, /لن تصل/);
});

test('the threshold stays close to the one-minute cron, not hours', () => {
  assert.ok(BOOKING_WORKER_STALE_AFTER_MINUTES >= 10);
  assert.ok(BOOKING_WORKER_STALE_AFTER_MINUTES <= 30);
});
