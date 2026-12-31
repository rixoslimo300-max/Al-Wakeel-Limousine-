import React, { useEffect, useRef, useState } from 'react';
import { Check, Share2, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { INSTALL_PAGE_TITLE, INSTALL_SHARE_DESCRIPTION } from '../../config/install-share.mjs';

interface InstallLandingProps {
  onClose: () => void;
}

// The browser can announce that the app is installable a moment after the page
// loads, so the card waits briefly before it falls back to written steps.
const INSTALL_EVENT_WAIT_MS = 3000;

const primaryButtonClass =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C9A96B] to-[#b38f52] px-5 py-3 text-sm font-bold text-[#171717] shadow-md shadow-[#C9A96B]/20 transition hover:brightness-110 active:scale-95';

export const InstallLanding: React.FC<InstallLandingProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [outcome, setOutcome] = useState<'idle' | 'accepted' | 'declined'>('idle');
  const [waited, setWaited] = useState(false);
  const openedInstalled = useRef(isInstalled);
  const primaryRef = useRef<HTMLButtonElement>(null);

  // Opened from the installed icon: nothing to install, go straight to the site.
  useEffect(() => {
    if (openedInstalled.current) onClose();
  }, [onClose]);

  // This card is a page of its own: the browser tab and the share text carry the
  // install title, not the home page's, and both go back when it closes.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = INSTALL_PAGE_TITLE;
    const description = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const previousDescription = description?.content ?? '';
    if (description) description.content = INSTALL_SHARE_DESCRIPTION;
    return () => {
      document.title = previousTitle;
      if (description) description.content = previousDescription;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), INSTALL_EVENT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    primaryRef.current?.focus();
  }, [isInstallable, outcome]);

  const handleInstall = async () => {
    const accepted = await install();
    setOutcome(accepted ? 'accepted' : 'declined');
  };

  const waiting = !isInstallable && !isIOS && !waited && outcome === 'idle';

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-[#101010] text-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-landing-title"
    >
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col items-center justify-center px-6 py-10 text-center">
        <img
          src="/pwa-192x192.png"
          alt=""
          width={96}
          height={96}
          className="h-24 w-24 rounded-2xl border border-[#C9A96B]/40"
        />
        <h2 id="install-landing-title" className="mt-6 text-xl font-bold text-[#DFC89B]">
          ثبّت تطبيق الوكيل ليموزين
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#F6F5F1]">
          احجز رحلتك من أيقونة على شاشة هاتفك الرئيسية بضغطة واحدة، من غير ما تفتح المتصفح.
        </p>

        <div className="mt-6 w-full space-y-3 text-right">
          {outcome === 'accepted' && (
            <div role="status" className="rounded-xl border border-[#C9A96B]/40 bg-[#171717] px-4 py-3 text-sm leading-relaxed">
              <p className="flex items-center gap-2 font-bold text-[#DFC89B]">
                <Check className="h-4 w-4 shrink-0 text-[#C9A96B]" />
                <span>تم تثبيت التطبيق</span>
              </p>
              <p className="mt-1 text-[#F6F5F1]">افتحه من أيقونة «الوكيل» على الشاشة الرئيسية في هاتفك.</p>
            </div>
          )}

          {outcome !== 'accepted' && isInstallable && (
            <button ref={primaryRef} type="button" onClick={handleInstall} className={primaryButtonClass}>
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>ثبّت التطبيق الآن</span>
            </button>
          )}

          {outcome !== 'accepted' && waiting && (
            <button type="button" disabled aria-busy="true" className={`${primaryButtonClass} opacity-60`}>
              <span>جارٍ تجهيز التثبيت...</span>
            </button>
          )}

          {outcome === 'declined' && (
            <p role="status" className="text-center text-xs text-[#9A9A96]">
              لم يكتمل التثبيت. يمكنك تثبيته في أي وقت من هذه الصفحة أو من قائمة الموقع.
            </p>
          )}

          {outcome !== 'accepted' && !isInstallable && !waiting && isIOS && (
            <div className="space-y-3 rounded-xl border border-[#C9A96B]/25 bg-[#171717] px-4 py-3 text-sm leading-relaxed text-[#F6F5F1]">
              <p className="text-xs text-[#DFC89B]">
                لازم تفتح اللينك من Safari نفسه. المتصفح اللي جوه واتساب وفيسبوك وإنستجرام ما بيعرضش خيار «إضافة إلى الشاشة الرئيسية».
              </p>
              <p>1. اضغط على أيقونة <strong className="text-[#C9A96B]">المشاركة</strong> (<Share2 className="mx-1 inline h-3.5 w-3.5" />).</p>
              <p>2. اختر <strong className="text-[#C9A96B]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</p>
              <p>3. اضغط <strong className="text-[#C9A96B]">إضافة (Add)</strong>.</p>
            </div>
          )}

          {outcome !== 'accepted' && !isInstallable && !waiting && !isIOS && isAndroid && (
            <div className="space-y-3 rounded-xl border border-[#C9A96B]/25 bg-[#171717] px-4 py-3 text-sm leading-relaxed text-[#F6F5F1]">
              <p className="text-xs text-[#DFC89B]">
                لو فتحت اللينك من داخل واتساب أو فيسبوك، اضغط <strong className="text-[#C9A96B]">⋮</strong> ثم <strong className="text-[#C9A96B]">فتح في Chrome</strong> وبعدها ثبّت التطبيق.
              </p>
              <p>1. من Chrome اضغط قائمة المتصفح <strong className="text-[#C9A96B]">⋮</strong>.</p>
              <p>2. اختر <strong className="text-[#C9A96B]">تثبيت التطبيق</strong> أو <strong className="text-[#C9A96B]">إضافة إلى الشاشة الرئيسية</strong>.</p>
              <p className="text-xs text-[#9A9A96]">إذا كان التطبيق مثبّتًا عندك بالفعل، افتحه من الشاشة الرئيسية.</p>
            </div>
          )}

          {outcome !== 'accepted' && !isInstallable && !waiting && !isIOS && !isAndroid && (
            <p className="rounded-xl border border-[#C9A96B]/25 bg-[#171717] px-4 py-3 text-sm leading-relaxed text-[#F6F5F1]">
              افتح هذا الرابط من هاتفك، أو من متصفح Chrome أو Edge على الكمبيوتر، لتثبيت التطبيق.
            </p>
          )}
        </div>

        <button
          ref={outcome === 'accepted' ? primaryRef : undefined}
          type="button"
          onClick={onClose}
          className="mt-5 text-sm font-medium text-[#DFC89B] underline underline-offset-4 hover:text-white"
        >
          {outcome === 'accepted' ? 'متابعة إلى الموقع' : 'متابعة إلى الموقع بدون تثبيت'}
        </button>
      </div>
    </div>
  );
};
