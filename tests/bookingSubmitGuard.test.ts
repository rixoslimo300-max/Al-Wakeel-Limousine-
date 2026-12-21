import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKING_SUBMIT_TIMEOUT_MESSAGE_AR,
  BOOKING_SUBMIT_TIMEOUT_MS,
  postBookingRequest,
} from '../src/lib/bookingSubmitGuard.ts';

/**
 * A stalled worker must end in a sentence the customer can read, not a spinner.
 * These tests drive the real abort signal with a fetch stand-in.
 */

const originalFetch = globalThis.fetch;

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

test('a stalled worker ends the booking submit with a clear message', async () => {
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      // A 5ms deadline can pass before this listener is attached on a loaded
      // machine; an already-aborted signal never fires the event, which left the
      // promise pending and failed the test instead of the code.
      const signal = init?.signal;
      if (!signal) return;
      if (signal.aborted) { reject(signal.reason); return; }
      // Node's AbortSignal.timeout timer is unref'd, so an idle process can exit
      // before the 5ms deadline and report a pending promise instead of a
      // timeout. Hold the loop open until the abort actually arrives.
      const keepAlive = setTimeout(() => {}, 2000);
      signal.addEventListener('abort', () => { clearTimeout(keepAlive); reject(signal.reason); }, { once: true });
    })) as typeof fetch;
  try {
    await assert.rejects(
      () => postBookingRequest('https://worker.test/api/bookings', { method: 'POST' }, 5),
      (error: Error) => {
        assert.equal(error.message, BOOKING_SUBMIT_TIMEOUT_MESSAGE_AR);
        return true;
      },
    );
  } finally {
    restoreFetch();
  }
});

test('a network failure keeps its own error instead of pretending it timed out', async () => {
  globalThis.fetch = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
  try {
    await assert.rejects(
      () => postBookingRequest('https://worker.test/api/bookings', { method: 'POST' }, 5),
      (error: Error) => {
        assert.equal(error.message, 'Failed to fetch');
        return true;
      },
    );
  } finally {
    restoreFetch();
  }
});

test('a healthy response passes straight through', async () => {
  globalThis.fetch = (() => Promise.resolve(new Response('{"ok":true}', { status: 200 }))) as typeof fetch;
  try {
    const response = await postBookingRequest('https://worker.test/api/bookings', { method: 'POST' });
    assert.equal(response.status, 200);
  } finally {
    restoreFetch();
  }
});

test('the deadline is long enough for a healthy submit and short enough to fail visibly', () => {
  assert.equal(BOOKING_SUBMIT_TIMEOUT_MS, 20_000);
  assert.ok(BOOKING_SUBMIT_TIMEOUT_MS > 5_000);
  assert.ok(BOOKING_SUBMIT_TIMEOUT_MS <= 30_000);
});
