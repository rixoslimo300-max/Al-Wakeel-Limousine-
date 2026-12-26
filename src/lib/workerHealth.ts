/**
 * Whether the booking-reminders worker is still running.
 *
 * The worker stamps `workerState/booking-scan-cursor` with
 * `lastSuccessfulBookingScanAt` at the end of every successful cron run (it
 * runs every five minutes). Nothing used to read that stamp, so a worker that stopped
 * was discovered only when a customer phoned about a reminder that never came.
 */

export const BOOKING_WORKER_STALE_AFTER_MINUTES = 20;
export const BOOKING_WORKER_STALE_AFTER_MS = BOOKING_WORKER_STALE_AFTER_MINUTES * 60_000;
export const BOOKING_WORKER_CURSOR_COLLECTION = 'workerState';
export const BOOKING_WORKER_CURSOR_DOCUMENT = 'booking-scan-cursor';
export const BOOKING_WORKER_CURSOR_PATH = `${BOOKING_WORKER_CURSOR_COLLECTION}/${BOOKING_WORKER_CURSOR_DOCUMENT}`;
export const BOOKING_WORKER_HEALTH_POLL_MS = 5 * 60_000;

export interface BookingWorkerScanState {
  /** True when the last successful run is older than the threshold, or was never recorded. */
  stale: boolean;
  /** ISO time of the last successful run, or null when it was never recorded. */
  lastRunAt: string | null;
  ageMinutes: number | null;
}

export function describeBookingWorkerScan(
  lastSuccessfulIso: string | null | undefined,
  now: number = Date.now(),
): BookingWorkerScanState {
  const parsed = Date.parse(String(lastSuccessfulIso ?? ''));
  if (!Number.isFinite(parsed)) {
    return { stale: true, lastRunAt: null, ageMinutes: null };
  }
  const ageMs = Math.max(0, now - parsed);
  return {
    stale: ageMs > BOOKING_WORKER_STALE_AFTER_MS,
    lastRunAt: new Date(parsed).toISOString(),
    ageMinutes: Math.floor(ageMs / 60_000),
  };
}

/** The sentence the admin sees. Short on purpose: it appears above his bookings. */
export function describeBookingWorkerScanAr(state: BookingWorkerScanState): string {
  if (!state.lastRunAt) {
    return 'عامل التذكيرات لم يسجل أي تشغيل ناجح. تنبيهات الحجوزات وتذكيرات الرحلات لن تصل حتى يعود.';
  }
  const when = new Date(state.lastRunAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
  return `آخر تشغيل ناجح لعامل التذكيرات كان ${when} (قبل ${state.ageMinutes} دقيقة). تنبيهات الحجوزات وتذكيرات الرحلات لن تصل حتى يعود.`;
}
