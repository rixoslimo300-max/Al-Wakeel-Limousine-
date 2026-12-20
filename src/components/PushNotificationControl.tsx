import React, { useEffect, useRef, useState } from 'react';
import { BellRing, CheckCircle2, Smartphone, X } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { describePushFailure, needsIosInstallGuidance, shouldOpenPushOnboarding } from '../lib/pushOnboarding';
import { isRunningInstalled } from '../lib/pwaInstallPrompt';

export const PushNotificationControl: React.FC<{ compact?: boolean; onboardingOnly?: boolean; suppressOnboarding?: boolean }> = ({ compact = false, onboardingOnly = false, suppressOnboarding = false }) => {
  const { user } = useNotifications();
  const previousUidRef = useRef<string | null>(null);
  const [supported, setSupported] = useState(false);
  const [supportChecked, setSupportChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState('');
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const iosInstallGuidance = needsIosInstallGuidance({
    userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
    standalone: isRunningInstalled(),
  });
  const [successNotice, setSuccessNotice] = useState(false);
  const configured = Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY);

  useEffect(() => {
    const currentUid = user?.uid || null;
    if (previousUidRef.current && previousUidRef.current !== currentUid) {
      sessionStorage.removeItem(`aw-push-dismissed-${previousUidRef.current}`);
    }
    previousUidRef.current = currentUid;

    if (!user || user.isAnonymous) {
      // Guest sessions may book without creating an account. Never interrupt
      // that flow with a push-permission prompt; wait for a permanent sign-in.
      setEnabled(false);
      setOnboardingOpen(false);
      setPermissionDenied(false);
    } else {
      const completed = localStorage.getItem(`aw-push-onboarding-${user.uid}`) === 'done';
      const permissionGranted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
      setEnabled(completed && permissionGranted);
      setPermissionDenied(typeof Notification !== 'undefined' && Notification.permission === 'denied');
      setOnboardingOpen(shouldOpenPushOnboarding({
        signedIn: true,
        anonymous: false,
        completed,
        permissionGranted,
        dismissedThisSession: sessionStorage.getItem(`aw-push-dismissed-${user.uid}`) === '1',
        suppressed: suppressOnboarding,
        permissionDenied: typeof Notification !== 'undefined' && Notification.permission === 'denied',
      }));
    }

    // A browser can rotate the token while the app is closed. Re-registering on
    // open keeps exactly one live document per device and retires the old one;
    // failures stay silent so a background refresh never nags the customer.
    if (user && !user.isAnonymous && typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        localStorage.getItem(`aw-push-onboarding-${user.uid}`) === 'done') {
      void import('../lib/firebaseMessaging')
        .then(({ enablePushNotifications }) => enablePushNotifications('granted'))
        .catch((error) => { console.warn('[Push] Background token refresh skipped:', error); });
    }

    const syncRegistrationState = () => {
      if (user && !user.isAnonymous) {
        setEnabled(localStorage.getItem(`aw-push-onboarding-${user.uid}`) === 'done');
      }
    };
    window.addEventListener('aw-push-registration-updated', syncRegistrationState);
    return () => window.removeEventListener('aw-push-registration-updated', syncRegistrationState);
  }, [suppressOnboarding, user]);

  useEffect(() => {
    let active = true;
    void import('../lib/firebaseMessagingCore')
      .then(({ isPushMessagingSupported }) => isPushMessagingSupported())
      .then((value) => {
        if (!active) return;
        setSupported(value);
        setSupportChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setSupported(false);
        setSupportChecked(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!successNotice) return;
    const timeout = window.setTimeout(() => setSuccessNotice(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [successNotice]);

  const handleEnable = async () => {
    if (busy || !user || user.isAnonymous || !supported || !configured) return;
    setBusy(true);
    setMessage('');
    try {
      if (typeof Notification === 'undefined') throw new Error('هذا المتصفح لا يدعم إشعارات الويب.');
      // Request permission before the first await so the browser still recognizes the click gesture.
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('لم يتم منح إذن إشعارات الهاتف.');
      const { enablePushNotifications } = await import('../lib/firebaseMessaging');
      await enablePushNotifications(permission);
      setEnabled(true);
      setMessage('تم تفعيل الإشعارات وتسجيل هذا الجهاز بنجاح.');
      localStorage.setItem(`aw-push-onboarding-${user.uid}`, 'done');
      window.dispatchEvent(new Event('aw-push-registration-updated'));
      setSuccessNotice(true);
      sessionStorage.removeItem(`aw-push-dismissed-${user.uid}`);
      setPermissionDenied(false);
      setOnboardingOpen(false);
    } catch (error) {
      // The browser's own wording never reaches a customer; the raw error stays
      // in the console for whoever is diagnosing the device.
      console.warn('[Push] Enabling notifications failed:', error);
      setMessage(describePushFailure(error));
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') setPermissionDenied(true);
    } finally {
      setBusy(false);
    }
  };


  const handleDisable = async () => {
    if (busy || !user) return;
    setBusy(true);
    setMessage('');
    try {
      const { disablePushNotifications } = await import('../lib/firebaseMessaging');
      await disablePushNotifications();
      setEnabled(false);
      setSuccessNotice(false);
      localStorage.removeItem(`aw-push-onboarding-${user.uid}`);
      window.dispatchEvent(new Event('aw-push-registration-updated'));
      setMessage('تم إيقاف الإشعارات على هذا الجهاز.');
    } catch (error) {
      console.warn('[Push] Disabling notifications failed:', error);
      setMessage(describePushFailure(error));
    } finally {
      setBusy(false);
    }
  };

  // A button that refuses to act must say why in words. Nothing here is allowed
  // to swallow a press silently.
  const blockedReason = !user || user.isAnonymous
    ? 'سجّل الدخول إلى حسابك أولًا لتفعيل إشعارات هذا الجهاز.'
    : !supportChecked
      ? 'جارٍ التحقق من دعم المتصفح للإشعارات؛ أعد الضغط بعد لحظة.'
      : !supported
        ? 'هذا المتصفح أو وضع التصفح الحالي لا يدعم إشعارات الويب.'
        : !configured
          ? 'مفتاح إشعارات الويب غير مضمّن في نسخة التطبيق الحالية.'
          : '';

  const statusText = !user || user.isAnonymous
    ? 'يمكنك إكمال الحجز كزائر. سجّل الدخول إلى حسابك لتفعيل إشعارات الهاتف.'
    : !configured
      ? 'مفتاح إشعارات الويب غير مضمّن في نسخة التطبيق الحالية.'
      : !supportChecked
        ? 'جارٍ التحقق من دعم المتصفح للإشعارات...'
        : !supported
          ? 'هذا المتصفح أو وضع التصفح الحالي لا يدعم إشعارات Firebase.'
          : enabled
            ? 'تم تسجيل هذا الجهاز لاستقبال التنبيهات.'
            : (typeof Notification !== 'undefined' && Notification.permission === 'granted'
              ? 'الإذن متاح؛ اضغط لتفعيل التنبيهات على هذا الجهاز.'
              : 'فعّل الإشعارات لاستقبال تنبيهات الحجز على هذا الجهاز.');

  return (
    <div className={onboardingOnly ? 'contents' : compact
      ? 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C9A96B]/20 bg-[#202020] px-3 py-2'
      : 'mx-5 my-3 rounded-2xl border border-[#C9A96B]/25 bg-[#202020] p-3'}>
      {!onboardingOnly && <>
      <div className="flex min-w-0 items-center gap-2">
        {enabled ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" /> : <Smartphone className="h-4 w-4 shrink-0 text-[#DFC89B]" />}
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">إشعارات الهاتف</p>
          <p className="text-[10px] text-[#A9A69E]">{statusText}</p>
        </div>
      </div>
      {configured && !onboardingOpen && (
        <button type="button" disabled={busy} onClick={() => { if (blockedReason) { setMessage(blockedReason); return; } void (enabled ? handleDisable() : handleEnable()); }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A96B] px-3 py-2 text-[10px] font-bold text-[#171717] disabled:opacity-50">
          <BellRing size={13} />
          {busy ? (enabled ? 'جارٍ الإيقاف...' : 'جارٍ التفعيل...') : enabled ? 'إيقاف الإشعارات' : 'تفعيل التنبيهات'}
        </button>
      )}

      {message && <p role="status" className="w-full text-[10px] text-[#DFC89B]">{message}</p>}
      </>}
      {onboardingOnly && successNotice && (
        <div role="status" aria-live="polite" dir="rtl" className="fixed bottom-5 right-4 left-4 z-[160] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[#C9A96B]/55 bg-[#1B1B1B] p-4 text-[#F6F5F1] shadow-[0_18px_50px_rgba(0,0,0,0.55)] sm:left-auto">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#DFC89B]" />
          <p className="flex-1 text-sm font-semibold leading-6">تم تفعيل إشعارات رحلتك وتسجيل هذا الجهاز بنجاح.</p>
          <button type="button" onClick={() => setSuccessNotice(false)} aria-label="إغلاق رسالة نجاح التفعيل" className="rounded-lg p-1 text-[#9A9A96] hover:text-white"><X className="h-4 w-4" /></button>
        </div>
      )}
      {!suppressOnboarding && onboardingOpen && user && !user.isAnonymous && supported && configured && !enabled && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="aw-push-onboarding-title">
          <div className="w-full max-w-lg rounded-3xl border border-[#C9A96B]/50 bg-[#202020] p-6 text-[#F6F5F1] shadow-2xl sm:p-8">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C9A96B]/40 bg-[#C9A96B]/10">
              <BellRing className="h-8 w-8 text-[#DFC89B]" />
            </div>
            <p className="mb-2 text-center text-[10px] font-semibold tracking-[0.18em] text-[#C9A96B]">AL WAKEEL™ LIMOUSINE</p>
            <h2 id="aw-push-onboarding-title" className="text-center text-xl font-bold sm:text-2xl">رحلتك… وإحنا معاك في كل تحديث</h2>
            <p className="mt-3 text-center text-sm leading-7 text-[#D5D2C9]">استقبل تأكيد الحجز وأي تحديث مهم يخص رحلتك فور صدوره، من غير ما تحتاج تتابع التطبيق بنفسك.</p>
            {permissionDenied ? (
              <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
                الإشعارات مرفوضة من إعدادات المتصفح حاليًا. افتح إعدادات الموقع من علامة القفل بجوار عنوان الصفحة، وغيّر الإشعارات إلى «السماح»، ثم ارجع واضغط إعادة المحاولة.
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-[#C9A96B]/20 bg-black/20 p-4 text-right">
                <p className="text-xs font-semibold text-[#DFC89B]">تفعيل واحد… وخطوتك خلصت</p>
                <p className="mt-2 text-xs leading-6 text-[#BDB9B0]">{typeof Notification !== 'undefined' && Notification.permission === 'granted'
                  ? 'إذن الإشعارات من المتصفح متاح بالفعل. بالضغط على الزر، هنسجل هذا الجهاز بأمان لاستقبال تأكيدات الحجز وتحديثات الرحلة.'
                  : 'لما تضغط «تفعيل إشعارات رحلتك»، هيظهر طلب السماح من المتصفح. بمجرد موافقتك، التطبيق هيسجل هذا الجهاز بأمان لاستقبال تأكيدات الحجز وتحديثات الرحلة. مش هنبدأ التسجيل قبل موافقتك.'}</p>
              </div>
            )}
            {message && !permissionDenied && (
              <p role="status" aria-live="polite" className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-center text-xs leading-6 text-amber-100">{message}</p>
            )}
            {iosInstallGuidance && (
              <div className="mt-5 rounded-xl border border-[#C9A96B]/30 bg-[#C9A96B]/10 p-4 text-right text-sm leading-7 text-[#F0E6D2]">
                على الآيفون، الإشعارات بتشتغل بعد إضافة التطبيق إلى الشاشة الرئيسية: اضغط زر المشاركة في سفاري، ثم «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من الأيقونة الجديدة. بعد كده تقدر تفعّل الإشعارات من هنا. حجوزاتك وتحديثاتها موجودة دائمًا في «حجوزاتي» داخل التطبيق.
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3">
              {!permissionDenied && !iosInstallGuidance && (
                <button type="button" disabled={busy} onClick={() => void handleEnable()} className="w-full rounded-xl bg-[#C9A96B] px-5 py-3.5 text-sm font-bold text-[#171717] shadow-lg shadow-[#C9A96B]/10 transition hover:bg-[#D8B978] disabled:opacity-60">
                  {busy ? 'جارٍ تفعيل التنبيهات…' : 'تفعيل إشعارات رحلتك'}
                </button>
              )}
              {permissionDenied && (
                <button type="button" disabled={busy} onClick={() => void handleEnable()} className="w-full rounded-xl bg-[#C9A96B] px-5 py-3.5 text-sm font-bold text-[#171717] disabled:opacity-60">
                  {busy ? 'جارٍ التحقق…' : 'إعادة المحاولة بعد السماح'}
                </button>
              )}
              <button type="button" onClick={() => { setOnboardingOpen(false); if (user) sessionStorage.setItem(`aw-push-dismissed-${user.uid}`, '1'); }} className="w-full rounded-xl border border-white/10 px-5 py-3 text-sm text-[#B9B6AE] transition hover:bg-white/5">
                ليس الآن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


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
          <p className="text-[11px] font-semibold text-[#DFC89B]">إشعار جديد</p>
          <h4 className="mt-0.5 text-sm font-bold text-white">{foregroundToast.title}</h4>
          <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[#D5D2C9]">{foregroundToast.body}</p>
          <button
            type="button"
            onClick={() => window.location.assign(foregroundToast.url)}
            className="mt-3 rounded-lg bg-[#C9A96B] px-3 py-2 text-[11px] font-bold text-[#171717] hover:bg-[#d6b87d]"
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
