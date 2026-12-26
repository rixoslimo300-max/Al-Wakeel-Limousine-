import React, { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';

export const PushForegroundListener: React.FC = () => {
  const { user } = useNotifications();
  const [foregroundToast, setForegroundToast] = useState<{ id: string; title: string; body: string; url: string } | null>(null);

  useEffect(() => {
    if (!user || typeof Notification === 'undefined') return;
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void import('../lib/firebaseMessagingCore').then(async ({
      isPushMessagingSupported,
      listenForForegroundPush,
    }) => {
      const supported = await isPushMessagingSupported();
      if (!active || !supported) return;
      const stop = await listenForForegroundPush(async (payload) => {
        if (!active || Notification.permission !== 'granted') return;
        const title = payload.notification?.title ||
          (typeof payload.data?.title === 'string' ? payload.data.title : 'الوكيل لخدمات الليموزين');
        const body = payload.notification?.body ||
          (typeof payload.data?.body === 'string' ? payload.data.body : 'لديك تحديث جديد');
        const requestedUrl = typeof payload.data?.url === 'string' ? payload.data.url : '/';
        let targetUrl = '/';
        try {
          const parsedTarget = new URL(requestedUrl, window.location.origin);
          if (parsedTarget.origin === window.location.origin) {
            targetUrl = `${parsedTarget.pathname}${parsedTarget.search}${parsedTarget.hash}`;
          }
        } catch {
          targetUrl = '/';
        }
        const toastId = typeof payload.data?.eventId === 'string' ? payload.data.eventId : `${Date.now()}`;
        setForegroundToast({ id: toastId, title, body, url: targetUrl });
        // Displaying and acknowledging are the notification context's single job.
        // This control only raises the in-page toast, so one push never shows two
        // system notifications and never writes two receipts.
      });
      if (active) unsubscribe = stop;
      else stop();
    }).catch((error) => {
      console.error('[Push] Foreground message listener failed:', error);
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [user]);

  return foregroundToast ? (
    <div
      key={foregroundToast.id}
      role="status"
      aria-live="assertive"
      dir="rtl"
      className="fixed bottom-5 right-4 left-4 z-[120] mx-auto max-w-md rounded-2xl border border-[#C9A96B]/55 bg-[#1B1B1B]/[.98] p-4 text-[#F6F5F1] shadow-[0_18px_50px_rgba(0,0,0,0.6)] sm:left-auto"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9A96B]/35 bg-[#C9A96B]/15">
          <BellRing className="h-4 w-4 text-[#DFC89B]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#DFC89B]">إشعار جديد</p>
          <h4 className="mt-0.5 text-sm font-bold text-white">{foregroundToast.title}</h4>
          <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[#D5D2C9]">{foregroundToast.body}</p>
          <button
            type="button"
            onClick={() => window.location.assign(foregroundToast.url)}
            className="mt-3 rounded-lg bg-[#C9A96B] px-3 py-2 text-xs font-bold text-[#171717] hover:bg-[#d6b87d]"
          >
            {foregroundToast.url.startsWith('/admin') ? 'فتح لوحة الإدارة' : 'فتح الإشعار'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setForegroundToast(null)}
          aria-label="إغلاق التنبيه"
          className="rounded-lg p-1 text-[#9A9A96] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  ) : null;
};
