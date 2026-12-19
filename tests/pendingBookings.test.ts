import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PENDING_BOOKING_MAX_ATTEMPTS,
  enqueuePendingBooking,
  flushPendingBookings,
  listPendingBookings,
  removePendingBooking,
  type PendingBookingEntry,
  type PendingBookingStore,
} from '../src/lib/pendingBookings.ts';
import { isRetryableRejection, type ServerBookingSubmission } from '../src/lib/bookingApi.ts';
import { describePendingBookingNotice } from '../src/lib/pendingBookingNotice.ts';

/**
 * A booking the worker did not accept is queued and retried, never written
 * anywhere else, and never sent twice. These tests drive the real logic through
 * an in-memory store so the behaviour is pinned without a browser.
 */

function memoryStore(): PendingBookingStore & { entries: Map<string, PendingBookingEntry> } {
  const entries = new Map<string, PendingBookingEntry>();
  return {
    entries,
    get: async (id) => entries.get(id) ?? null,
    put: async (entry) => { entries.set(entry.bookingId, entry); },
    remove: async (id) => { entries.delete(id); },
    all: async () => [...entries.values()],
  };
}

function submission(bookingId: string): ServerBookingSubmission {
  return {
    bookingId,
    mode: 'transfer',
    record: { customerName: 'عميل', estimatedPrice: 850 },
  };
}

test('a failed submission is kept with the id it already carries', async () => {
  const store = memoryStore();
  const result = await enqueuePendingBooking(submission('booking-1'), { store });
  assert.deepEqual(result, { queued: true, bookingId: 'booking-1' });
  const queued = await listPendingBookings({ store });
  assert.equal(queued.length, 1);
  assert.equal(queued[0].bookingId, 'booking-1');
  assert.equal(queued[0].attempts, 0);
  assert.equal(queued[0].abandoned, false);
});

test('the same id is never queued twice', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  const second = await enqueuePendingBooking(submission('booking-1'), { store });
  assert.deepEqual(second, { queued: false, reason: 'already_queued', bookingId: 'booking-1' });
  assert.equal((await listPendingBookings({ store })).length, 1);
});

test('a retry that the worker accepts leaves the queue', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  const seen: string[] = [];
  const report = await flushPendingBookings({
    store,
    submit: async (queued) => { seen.push(queued.bookingId); },
  });
  assert.deepEqual(seen, ['booking-1']);
  assert.deepEqual(report.accepted, ['booking-1']);
  assert.equal((await listPendingBookings({ store })).length, 0);
});

test('a retry that fails again stays queued with its error and one more attempt', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  const report = await flushPendingBookings({
    store,
    submit: async () => { throw new Error('تعذر اعتماد سعر الحجز وتسجيله من الخادم. لم يتم إرسال الطلب.'); },
  });
  assert.deepEqual(report.failed, ['booking-1']);
  const [entry] = await listPendingBookings({ store });
  assert.equal(entry.attempts, 1);
  assert.match(String(entry.lastError), /تعذر اعتماد سعر الحجز/);
  assert.equal(entry.abandoned, false);
});

test('a submission is abandoned after the attempt limit and stops retrying', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  for (let attempt = 1; attempt < PENDING_BOOKING_MAX_ATTEMPTS; attempt += 1) {
    await flushPendingBookings({ store, submit: async () => { throw new Error('offline'); } });
  }
  const finalReport = await flushPendingBookings({ store, submit: async () => { throw new Error('offline'); } });
  assert.deepEqual(finalReport.abandoned, ['booking-1']);
  const [entry] = await listPendingBookings({ store });
  assert.equal(entry.abandoned, true);
  assert.equal(entry.attempts, PENDING_BOOKING_MAX_ATTEMPTS);

  const afterAbandon = await flushPendingBookings({ store, submit: async () => { throw new Error('should not run'); } });
  assert.equal(afterAbandon.attempted, 0, 'an abandoned submission is not retried by itself');
});

test('the queue survives a store that cannot be opened, without pretending it worked', async () => {
  const broken: PendingBookingStore = {
    get: async () => { throw new Error('indexeddb_unavailable'); },
    put: async () => { throw new Error('indexeddb_unavailable'); },
    remove: async () => { throw new Error('indexeddb_unavailable'); },
    all: async () => { throw new Error('indexeddb_unavailable'); },
  };
  const enqueue = await enqueuePendingBooking(submission('booking-1'), { store: broken });
  assert.deepEqual(enqueue, { queued: false, reason: 'storage_unavailable', bookingId: 'booking-1' });
  assert.deepEqual(await listPendingBookings({ store: broken }), []);
  const report = await flushPendingBookings({ store: broken, submit: async () => undefined });
  assert.equal(report.storageUnavailable, true);
  assert.equal(report.attempted, 0);
});

test('removing a queued submission is how the form clears the saved notice', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  await removePendingBooking('booking-1', { store });
  assert.equal((await listPendingBookings({ store })).length, 0);
});

test('two queued submissions are retried independently', async () => {
  const store = memoryStore();
  await enqueuePendingBooking(submission('booking-1'), { store });
  await enqueuePendingBooking(submission('booking-2'), { store });
  const report = await flushPendingBookings({
    store,
    submit: async (queued) => { if (queued.bookingId === 'booking-2') throw new Error('offline'); },
  });
  assert.deepEqual(report.accepted, ['booking-1']);
  assert.deepEqual(report.failed, ['booking-2']);
  const remaining = await listPendingBookings({ store });
  assert.deepEqual(remaining.map((entry) => entry.bookingId), ['booking-2']);
});

test('only a rejection the worker may accept later is queued', () => {
  assert.equal(isRetryableRejection(500, null), true, 'a worker error is worth retrying');
  assert.equal(isRetryableRejection(429, { error: 'booking_rate_limited' }), true, 'a rate limit clears');
  assert.equal(isRetryableRejection(503, { error: 'booking_rate_limit_unavailable' }), true);
  assert.equal(isRetryableRejection(502, { error: 'client_identity_unavailable' }), true);
  assert.equal(isRetryableRejection(200, null), true, 'a non-JSON body is a failed answer, not a verdict');
  assert.equal(isRetryableRejection(422, { error: 'pricing_validation_failed' }), false, 'a pricing verdict is not retried');
  assert.equal(isRetryableRejection(422, { error: 'booking_consent_required' }), false);
  assert.equal(isRetryableRejection(409, { error: 'booking_id_conflict' }), false, 'the id already exists with other data');
  assert.equal(isRetryableRejection(403, { error: 'origin_not_allowed' }), false);
});

test('a queued booking tells the customer it will be sent automatically', () => {
  const notice = describePendingBookingNotice({ abandoned: false });
  assert.equal(notice.text, 'طلبك محفوظ وسيتم إرساله تلقائياً');
  assert.equal(notice.promisesAutomaticSend, true);
});

test('an abandoned booking does not promise an automatic send', () => {
  const notice = describePendingBookingNotice({ abandoned: true });
  assert.equal(notice.promisesAutomaticSend, false);
  assert.ok(!notice.text.includes('تلقائياً'), notice.text);
});
