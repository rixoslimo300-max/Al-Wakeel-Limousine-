import React from 'react';
import { COMPANY_WHATSAPP_URL } from '../lib/contactChannels';
import { isStaleChunkError, reloadOnceForStaleChunk } from '../lib/chunkReload';

type AppErrorBoundaryProps = { children: React.ReactNode };
type AppErrorBoundaryState = { failed: boolean };

/** Keeps a render failure from leaving customers with a blank application. */
export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    if (isStaleChunkError(error) && reloadOnceForStaleChunk()) return;
    console.error('[App] Unhandled render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="min-h-screen flex items-center justify-center bg-[#101010] px-6 py-16 text-[#F6F5F1]">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-extrabold leading-snug">تعذّر تحميل هذا الجزء من الموقع</h1>
          <p className="mt-3 text-base leading-relaxed text-[#9A9A96]">
            غالبًا صدر تحديث جديد أثناء فتح الصفحة، أو انقطع الاتصال. أعد تحميل الصفحة للمتابعة، أو أرسل طلبك عبر واتساب.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-12 rounded-xl bg-[#C9A96B] px-6 font-bold text-[#101010] hover:bg-[#d4b679] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6F5F1]"
            >
              إعادة تحميل الصفحة
            </button>
            <a
              href={COMPANY_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-12 inline-flex items-center justify-center rounded-xl border border-[#C9A96B]/60 px-6 font-bold text-[#DFC89B] hover:border-[#C9A96B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6F5F1]"
            >
              التواصل عبر واتساب
            </a>
          </div>
        </div>
      </main>
    );
  }
}
