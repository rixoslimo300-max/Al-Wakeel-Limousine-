import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CarFront,
  Check,
  CheckCheck,
  ChevronLeft,
  Mail,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import {
  formatNotificationDateTime,
  NOTIFICATION_TYPE_LABELS_AR,
  resolveNotificationType,
} from '../lib/notificationPresentation';
import type { NotificationType, UserNotification } from '../types';
import { PushNotificationControl } from './PushNotificationControlUI';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDrawer: () => void;
  onNavigateTarget: (target: 'my-bookings' | 'profile') => void;
}

function TypeIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'assignment_confirmed':
      return <CarFront className="w-4 h-4 text-emerald-300 shrink-0" />;
    case 'booking_status':
      return <Calendar className="w-4 h-4 text-[#DFC89B] shrink-0" />;
    case 'operational_alert':
      return <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />;
    default:
      return <Mail className="w-4 h-4 text-[#C9A96B] shrink-0" />;
  }
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  onOpenDrawer,
  onNavigateTarget,
}) => {
  const {
    user,
    notifications,
    unreadCount,
    loading,
    offlineMode,
    error,
    latestLiveNotification,
    dismissLiveAlert,
    markAsOpened,
    markAsRead,
    markAllAsRead,
    retryConnection,
  } = useNotifications();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const [expandedNotificationIds, setExpandedNotificationIds] = useState<string[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current; if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
      if (focusable.length === 0) { event.preventDefault(); dialog.focus(); return; }
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('keydown', handleKeyDown); if (previouslyFocused?.isConnected) previouslyFocused.focus(); };
  }, [isOpen, onClose]);

  const visibleNotifications = useMemo(
    () => (filter === 'unread' ? notifications.filter((item) => !item.isRead) : notifications),
    [notifications, filter]
  );

  if (!user) {
    return isOpen ? (
      <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[95] flex justify-start" dir="rtl" role="dialog" aria-modal="true" aria-label="مركز الإشعارات">
        <button type="button" aria-label="إغلاق مركز الإشعارات" className="fixed inset-0 bg-[#101010]/75 backdrop-blur-sm" onClick={onClose} />
        <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C9A96B]/25 bg-[#171717] p-5 text-[#F6F5F1] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#C9A96B]/20 pb-4">
            <div className="flex items-center gap-2.5">
              <Bell className="h-5 w-5 text-[#DFC89B]" />
              <h2 className="text-base font-bold text-white">مركز الإشعارات</h2>
            </div>
            <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="إغلاق مركز الإشعارات" className="rounded-lg p-2 text-[#9A9A96] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Bell className="h-10 w-10 text-[#C9A96B]/70" />
            <h3 className="mt-4 text-sm font-bold text-white">سجّل الدخول لمتابعة إشعاراتك</h3>
            <p className="mt-2 max-w-xs text-xs leading-6 text-[#9A9A96]">مركز الإشعارات مرتبط بحسابك المسجل. سجّل الدخول بحساب Google لعرض تحديثات الحجوزات ورسائل الإدارة على هذا الجهاز.</p>
            <button type="button" onClick={() => { onClose(); onNavigateTarget('profile'); }} className="mt-5 rounded-xl bg-[#C9A96B] px-5 py-3 text-xs font-bold text-[#171717]">
              الانتقال إلى حسابي
            </button>
          </div>
        </aside>
      </div>
    ) : null;
  }

  const handleNotificationAction = async (item: UserNotification) => {
    await markAsOpened(item);
    const target = item.bookingId || item.targetRoute === 'my-bookings' ? 'my-bookings' : 'profile';
    onClose();
    dismissLiveAlert();
    onNavigateTarget(target);
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllAsRead();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <>
      {/* Realtime In-App Live Toast (no browser Notification API / no device registration) */}
      {latestLiveNotification && !isOpen && (
        <div
          role="status"
          aria-live="polite"
          dir="rtl"
          className="fixed bottom-5 right-4 left-4 sm:left-auto sm:w-[400px] z-[90] rounded-2xl border border-[#C9A96B]/45 bg-[#1B1B1B]/95 p-4 text-[#F6F5F1] shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9A96B]/30 bg-[#C9A96B]/15">
              <Bell className="w-4 h-4 text-[#DFC89B]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#DFC89B]">
                إشعار جديد · {NOTIFICATION_TYPE_LABELS_AR[resolveNotificationType(latestLiveNotification)]}
              </p>
              <h4 className="mt-0.5 truncate text-sm font-bold text-white">
                {latestLiveNotification.title}
              </h4>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#D5D2C9]">
                {latestLiveNotification.body}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (latestLiveNotification.bookingId || latestLiveNotification.targetRoute) {
                      void handleNotificationAction(latestLiveNotification);
                    } else {
                      dismissLiveAlert();
                      onOpenDrawer();
                    }
                  }}
                  className="rounded-lg bg-[#C9A96B] px-3 py-1.5 text-xs font-bold text-[#171717] hover:bg-[#d6b87d]"
                >
                  {latestLiveNotification.bookingId ? 'عرض الحجز' : 'فتح الإشعارات'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissLiveAlert();
                    onOpenDrawer();
                  }}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#B7B7B7] hover:text-white"
                >
                  عرض في الصندوق
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissLiveAlert}
              aria-label="إغلاق التنبيه"
              className="rounded-lg p-1 text-[#9A9A96] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Notification Center Drawer */}
      {isOpen && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-[95] flex justify-start"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="مركز الإشعارات"
        >
          <div
            className="fixed inset-0 bg-[#101010]/75 backdrop-blur-sm transition-opacity"
            onClick={onClose}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#C9A96B]/25 bg-[#171717] text-[#F6F5F1] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#C9A96B]/20 bg-[#222222]/80 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A96B]/30 bg-[#C9A96B]/10">
                  <Bell className="w-5 h-5 text-[#DFC89B]" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-white">مركز الإشعارات</h2>
                  <p className="text-xs text-[#9A9A96]">
                    {unreadCount > 0 ? `${unreadCount} إشعار غير مقروء` : 'جميع الإشعارات مقروءة'}
                  </p>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="إغلاق مركز الإشعارات"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171717] text-[#9A9A96] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PushNotificationControl suppressOnboarding />

            {/* Filter & Mark All Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3 bg-[#1B1B1B]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === 'all'
                      ? 'bg-[#C9A96B] text-[#171717] font-bold'
                      : 'bg-[#252525] text-[#B7B7B7] hover:text-white'
                  }`}
                >
                  الكل ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('unread')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === 'unread'
                      ? 'bg-[#C9A96B] text-[#171717] font-bold'
                      : 'bg-[#252525] text-[#B7B7B7] hover:text-white'
                  }`}
                >
                  غير مقروءة ({unreadCount})
                </button>
              </div>
              <button
                type="button"
                disabled={unreadCount === 0 || markingAll}
                onClick={() => void handleMarkAll()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A96B]/30 px-2.5 py-1.5 text-xs text-[#DFC89B] hover:bg-[#C9A96B]/10 disabled:opacity-40"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{markingAll ? 'جارٍ التحديث...' : 'تحديد الكل كمقروء'}</span>
              </button>
            </div>

            {/* Connection / Error Notices */}
            {offlineMode && (
              <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>وضع عدم الاتصال — يتم عرض آخر الإشعارات المحفوظة محليًا لحسابك.</span>
              </div>
            )}
            {error && (
              <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-xs text-rose-200">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </span>
                <button
                  type="button"
                  onClick={retryConnection}
                  className="rounded-lg border border-rose-300/30 px-2 py-1 text-xs hover:bg-rose-400/10"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loading && notifications.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#9A9A96]">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#C9A96B]" />
                  <span>جارٍ تحميل إشعارات حسابك...</span>
                </div>
              ) : visibleNotifications.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 py-16 px-5 text-center">
                  <Bell className="mx-auto w-9 h-9 text-[#C9A96B]/70" />
                  <p className="mt-3 text-sm font-semibold text-white">
                    {filter === 'unread' ? 'لا توجد إشعارات غير مقروءة' : 'لا توجد إشعارات بعد'}
                  </p>
                  <p className="mt-1.5 text-xs leading-6 text-[#9A9A96]">
                    تصل تحديثات الحجوزات وتخصيص المركبات ورسائل الإدارة إلى حسابك هنا فور صدورها.
                  </p>
                </div>
              ) : (
                visibleNotifications.map((item) => {
                  const type = resolveNotificationType(item);
                  return (
                    <article
                      key={item.id}
                      className={`rounded-2xl border p-4 transition-colors ${
                        item.isRead
                          ? 'border-white/10 bg-[#202020]'
                          : 'border-[#C9A96B]/45 bg-[#C9A96B]/[.08]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <TypeIcon type={type} />
                          <span className="text-xs font-medium text-[#DFC89B]">
                            {NOTIFICATION_TYPE_LABELS_AR[type]}
                          </span>
                          {!item.isRead && (
                            <span
                              aria-label="غير مقروء"
                              className="inline-block h-2 w-2 rounded-full bg-[#C9A96B]"
                            />
                          )}
                        </div>
                        <span className="text-xs text-[#9A9A96] whitespace-nowrap">
                          {formatNotificationDateTime(item.createdAt)}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      {item.openedAt || expandedNotificationIds.includes(item.id) ? (
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-6 text-[#D5D2C9]">
                          {item.body}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs leading-6 text-[#9A9A96]">محتوى الرسالة — اضغط «فتح الرسالة» لعرضه وتسجيل وقت الفتح.</p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <div className="flex items-center gap-2">
                          {(item.bookingId || item.targetRoute === 'my-bookings') && (
                            <button
                              type="button"
                              onClick={() => void handleNotificationAction(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#C9A96B]/15 border border-[#C9A96B]/30 px-2.5 py-1.5 text-xs font-semibold text-[#DFC89B] hover:bg-[#C9A96B]/25"
                            >
                              <span>عرض الحجز</span>
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {item.targetRoute === 'profile' && !item.bookingId && (
                            <button
                              type="button"
                              onClick={() => void handleNotificationAction(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#C9A96B]/15 border border-[#C9A96B]/30 px-2.5 py-1.5 text-xs font-semibold text-[#DFC89B] hover:bg-[#C9A96B]/25"
                            >
                              <span>فتح حسابي</span>
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!item.openedAt && !expandedNotificationIds.includes(item.id) && (
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedNotificationIds((current) => [...current, item.id]);
                                void markAsOpened(item);
                              }}
                              className="rounded-lg border border-[#C9A96B]/30 px-2.5 py-1 text-xs text-[#DFC89B] hover:bg-[#C9A96B]/15"
                            >
                              فتح الرسالة
                            </button>
                          )}
                          {item.openedAt && (
                            <span className="text-xs text-sky-300">فُتحت · {formatNotificationDateTime(item.openedAt)}</span>
                          )}
                          {item.isRead ? (
                            <span className="inline-flex items-center gap-1 text-xs text-[#9A9A96]">
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>تم تأكيد القراءة</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void markAsRead(item)}
                              className="rounded-lg border border-emerald-400/25 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-400/10"
                            >
                              تأكيد القراءة
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-white/10 bg-[#1B1B1B] px-5 py-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTarget('profile');
                }}
                className="text-xs font-medium text-[#DFC89B] hover:text-white inline-flex items-center gap-1"
              >
                <span>عرض الإشعارات في مساحتي الشخصية</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs text-[#9A9A96]">مرتبط بحسابك</span>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
