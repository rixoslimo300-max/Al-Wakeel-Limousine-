/**
 * A booking that the worker did not accept is not lost.
 *
 * The worker is the only writer of a booking, and it prices the trip itself.
 * When it cannot be reached, the submission is kept here with the stable id it
 * already carries and is retried until the worker accepts it. Nothing is
 * written to Firestore by this module, so a queued booking is never a booking
 * the office can see: it becomes one only when the worker records it.
 *
 * The id is the de-duplication key. A retry reuses the same id, the worker is
 * idempotent on it, and an id that is already queued is never queued twice.
 */
import type { ServerBookingSubmission } from './bookingApi';

export const PENDING_BOOKING_DB_NAME = 'aw-pending-bookings';
export const PENDING_BOOKING_STORE_NAME = 'submissions';
export const PENDING_BOOKING_DB_VERSION = 1;
/** After this many failed attempts the queue stops retrying on its own and the entry is flagged. */
export const PENDING_BOOKING_MAX_ATTEMPTS = 10;

export interface PendingBookingEntry {
  bookingId: string;
  submission: ServerBookingSubmission;
  queuedAt: string;
  lastAttemptAt: string | null;
  attempts: number;
  lastError: string | null;
  abandoned: boolean;
}

export interface PendingBookingStore {
  get(bookingId: string): Promise<PendingBookingEntry | null>;
  put(entry: PendingBookingEntry): Promise<void>;
  remove(bookingId: string): Promise<void>;
  all(): Promise<PendingBookingEntry[]>;
}

export type EnqueueResult =
  | { queued: true; bookingId: string }
  | { queued: false; reason: 'already_queued' | 'storage_unavailable'; bookingId: string };

export interface FlushReport {
  attempted: number;
  accepted: string[];
  failed: string[];
  abandoned: string[];
  storageUnavailable: boolean;
}

/** IndexedDB-backed store. Private-mode or blocked storage makes every call throw. */
export function createIndexedDbPendingBookingStore(): PendingBookingStore {
  const open = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('indexeddb_unavailable'));
        return;
      }
      const request = indexedDB.open(PENDING_BOOKING_DB_NAME, PENDING_BOOKING_DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(PENDING_BOOKING_STORE_NAME)) {
          database.createObjectStore(PENDING_BOOKING_STORE_NAME, { keyPath: 'bookingId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('indexeddb_open_failed'));
    });

  const withStore = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> => {
    const database = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(PENDING_BOOKING_STORE_NAME, mode);
        const request = work(transaction.objectStore(PENDING_BOOKING_STORE_NAME));
        request.onsuccess = () => resolve(request.result as T);
        request.onerror = () => reject(request.error ?? new Error('indexeddb_request_failed'));
      });
    } finally {
      database.close();
    }
  };

  return {
    get: (bookingId) => withStore<PendingBookingEntry | undefined>('readonly', (store) => store.get(bookingId))
      .then((value) => value ?? null),
    put: (entry) => withStore<IDBValidKey>('readwrite', (store) => store.put(entry)).then(() => undefined),
    remove: (bookingId) => withStore<undefined>('readwrite', (store) => store.delete(bookingId)).then(() => undefined),
    all: () => withStore<PendingBookingEntry[]>('readonly', (store) => store.getAll()).then((value) => value ?? []),
  };
}

let defaultStore: PendingBookingStore | null = null;
function storeOrDefault(store?: PendingBookingStore): PendingBookingStore {
  if (store) return store;
  if (!defaultStore) defaultStore = createIndexedDbPendingBookingStore();
  return defaultStore;
}

/** Keep a submission the worker did not accept. Safe to call twice with the same id. */
export async function enqueuePendingBooking(
  submission: ServerBookingSubmission,
  options: { store?: PendingBookingStore; now?: () => number } = {},
): Promise<EnqueueResult> {
  const store = storeOrDefault(options.store);
  const now = options.now ?? Date.now;
  try {
    const existing = await store.get(submission.bookingId);
    if (existing) return { queued: false, reason: 'already_queued', bookingId: submission.bookingId };
    await store.put({
      bookingId: submission.bookingId,
      submission,
      queuedAt: new Date(now()).toISOString(),
      lastAttemptAt: null,
      attempts: 0,
      lastError: null,
      abandoned: false,
    });
    return { queued: true, bookingId: submission.bookingId };
  } catch {
    return { queued: false, reason: 'storage_unavailable', bookingId: submission.bookingId };
  }
}

export async function listPendingBookings(options: { store?: PendingBookingStore } = {}): Promise<PendingBookingEntry[]> {
  try {
    const entries = await storeOrDefault(options.store).all();
    return entries.sort((a, b) => Date.parse(a.queuedAt) - Date.parse(b.queuedAt));
  } catch {
    return [];
  }
}

export async function removePendingBooking(bookingId: string, options: { store?: PendingBookingStore } = {}): Promise<void> {
  try {
    await storeOrDefault(options.store).remove(bookingId);
  } catch {
    /* storage gone: nothing to clean up */
  }
}

/**
 * Try every queued submission once. An accepted submission leaves the queue; a
 * rejected one stays with its error and one more attempt; one that has used all
 * its attempts is flagged abandoned so it stops retrying by itself but stays
 * visible to the admin.
 */
export async function flushPendingBookings(options: {
  store?: PendingBookingStore;
  submit?: (submission: ServerBookingSubmission) => Promise<unknown>;
  now?: () => number;
  maxAttempts?: number;
} = {}): Promise<FlushReport> {
  const store = storeOrDefault(options.store);
  const submit = options.submit ?? (async (submission: ServerBookingSubmission) => {
    const bookingApi = await import('./bookingApi');
    return bookingApi.createServerAuthoritativeBooking(submission);
  });
  const now = options.now ?? Date.now;
  const maxAttempts = options.maxAttempts ?? PENDING_BOOKING_MAX_ATTEMPTS;
  const report: FlushReport = { attempted: 0, accepted: [], failed: [], abandoned: [], storageUnavailable: false };

  let entries: PendingBookingEntry[];
  try {
    entries = await store.all();
  } catch {
    report.storageUnavailable = true;
    return report;
  }

  for (const entry of entries) {
    if (entry.abandoned) continue;
    report.attempted += 1;
    try {
      await submit(entry.submission);
      await store.remove(entry.bookingId).catch(() => undefined);
      report.accepted.push(entry.bookingId);
    } catch (error) {
      const attempts = entry.attempts + 1;
      const abandoned = attempts >= maxAttempts;
      await store.put({
        ...entry,
        attempts,
        lastAttemptAt: new Date(now()).toISOString(),
        lastError: error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300),
        abandoned,
      }).catch(() => undefined);
      if (abandoned) report.abandoned.push(entry.bookingId);
      else report.failed.push(entry.bookingId);
    }
  }
  return report;
}
