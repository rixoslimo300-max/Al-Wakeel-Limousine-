import React, { useEffect, useState } from 'react';
import { doc, getDocFromServer, db } from '../lib/firebaseFirestore';
import { AlertTriangle } from 'lucide-react';
import {
  BOOKING_WORKER_CURSOR_COLLECTION,
  BOOKING_WORKER_CURSOR_DOCUMENT,
  BOOKING_WORKER_HEALTH_POLL_MS,
  describeBookingWorkerScan,
  describeBookingWorkerScanAr,
  type BookingWorkerScanState,
} from '../lib/workerHealth';

/**
 * A red bar above the admin's bookings when the reminders worker has stopped.
 * It reads the stamp the worker writes on every successful run; a failed read
 * stays silent so a permission or network hiccup never fakes an outage.
 */
export const AdminWorkerHealthBanner: React.FC = () => {
  const [state, setState] = useState<BookingWorkerScanState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const read = async () => {
      try {
        const snapshot = await getDocFromServer(doc(db, BOOKING_WORKER_CURSOR_COLLECTION, BOOKING_WORKER_CURSOR_DOCUMENT));
        if (cancelled) return;
        const lastSuccessful = snapshot.exists() ? String(snapshot.data()?.lastSuccessfulBookingScanAt ?? '') : '';
        setState(describeBookingWorkerScan(lastSuccessful));
      } catch {
        if (!cancelled) setState(null);
      }
    };
    void read();
    const timer = window.setInterval(() => { void read(); }, BOOKING_WORKER_HEALTH_POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  if (!state?.stale) return null;

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-right"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
      <div>
        <p className="text-sm font-bold text-red-200">التذكيرات متوقفة</p>
        <p className="mt-1 text-xs leading-relaxed text-red-100/90">{describeBookingWorkerScanAr(state)}</p>
      </div>
    </div>
  );
};
