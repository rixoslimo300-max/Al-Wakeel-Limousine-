import React from 'react';
import { COMPANY_WHATSAPP_URL, COMPANY_TEL_HREF } from '../lib/companyContact';
import { logReload } from '../lib/reloadLog';
import { reloadKeepingPlace } from '../lib/scrollRestore';

const BOOKING_CHUNK_RELOAD_KEY = 'alwakeel_booking_chunk_reload_attempted_v1';

interface BookingModalErrorBoundaryProps {
  children: React.ReactNode;
}

interface BookingModalErrorBoundaryState {
  hasError: boolean;
}

export class BookingModalErrorBoundary extends React.Component<
  BookingModalErrorBoundaryProps,
  BookingModalErrorBoundaryState
> {
  state: BookingModalErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): BookingModalErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Booking modal failed to load or render', error);
    try {
      if (window.sessionStorage.getItem(BOOKING_CHUNK_RELOAD_KEY) !== '1') {
        window.sessionStorage.setItem(BOOKING_CHUNK_RELOAD_KEY, '1');
        logReload('booking-chunk', { message: error?.message ?? '' });
        // The form could not be loaded at all, so the page has to come back;
        // the reader's place is written down first so they are not dropped at
        // the top of the home page.
        reloadKeepingPlace();
      }
    } catch {
      // Keep the visible recovery screen when storage is unavailable.
    }
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[#101010] px-5 py-8 text-[#F6F5F1]"
        dir="rtl"
        role="alert"
        aria-live="assertive"
      >
        <section className="w-full max-w-md rounded-2xl border border-[#C9A96B]/30 bg-[#1B1B1B] p-6 text-center shadow-2xl">
          <h2 className="text-lg font-bold text-white">تعذر تحميل نموذج الحجز</h2>
          <p className="mt-3 text-sm leading-7 text-[#C7C7C2]">
            قد يكون الموقع اتحدّث أثناء فتح الصفحة أو تعذر تحميل أحد الملفات. أعد تحميل الموقع مرة أخرى، ولو استمرت المشكلة تواصل معنا مباشرة وسنرتب حجزك.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <a
              href={COMPANY_TEL_HREF}
              className="rounded-xl border border-[#C9A96B]/50 px-3 py-3 text-sm font-bold text-[#E5D2A9]"
            >
              اتصال مباشر
            </a>
            <a
              href={COMPANY_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-[#C9A96B] px-3 py-3 text-sm font-bold text-[#171717]"
            >
              واتساب
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              try {
                window.sessionStorage.removeItem(BOOKING_CHUNK_RELOAD_KEY);
              } catch {
                // Reload remains available when storage is blocked.
              }
              window.location.reload();
            }}
            className="mt-4 w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white"
          >
            إعادة تحميل الموقع
          </button>
        </section>
      </div>
    );
  }
}

export const BookingModalChunkReady: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  React.useEffect(() => {
    try {
      window.sessionStorage.removeItem(BOOKING_CHUNK_RELOAD_KEY);
    } catch {
      // The guard still prevents an infinite reload loop when storage is available.
    }
  }, []);

  return <>{children}</>;
};
