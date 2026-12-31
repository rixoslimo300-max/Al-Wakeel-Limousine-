import React, { useState } from 'react';
import { Download, Share2, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'navbar' | 'banner' | 'pill';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  variant = 'navbar',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    if (variant === 'pill') {
      return (
        <button
          onClick={install}
          type="button"
          aria-label="تثبيت التطبيق على جهازك"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C9A96B]/15 hover:bg-[#C9A96B]/25 border border-[#C9A96B]/35 text-[#DFC89B] hover:text-white text-xs font-semibold transition ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#C9A96B]" />
          <span>تثبيت التطبيق</span>
        </button>
      );
    }

    return (
      <button
        onClick={install}
        type="button"
        aria-label="تثبيت تطبيق الوكيل ليموزين"
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C9A96B] to-[#b38f52] hover:brightness-110 text-[#171717] text-xs font-bold shadow-md shadow-[#C9A96B]/20 transition active:scale-95 whitespace-nowrap ${className}`}
      >
        <Smartphone className="w-4 h-4 shrink-0 text-[#171717]" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (!isIOS && !isAndroid) return null;

  const title = isIOS
    ? 'تثبيت تطبيق الوكيل على iPhone / iPad'
    : 'تثبيت تطبيق الوكيل على Android';
  const closeGuide = () => setShowGuide(false);

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        type="button"
        aria-label={title}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9A96B]/35 bg-[#171717]/80 hover:bg-[#171717] text-[#DFC89B] text-xs font-medium transition ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#C9A96B]" />
        <span>{isIOS ? 'تثبيت على iOS' : 'طريقة تثبيت التطبيق'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#171717] border border-[#C9A96B]/40 p-6 shadow-2xl text-white text-right" role="dialog" aria-modal="true" aria-labelledby="pwa-install-guide-title">
            <div className="flex items-center justify-between pb-3 border-b border-[#C9A96B]/20 mb-4">
              <h3 id="pwa-install-guide-title" className="text-base font-bold text-[#DFC89B]">{title}</h3>
              <button type="button" onClick={closeGuide} aria-label="إغلاق تعليمات التثبيت" className="p-1 rounded-lg text-[#9A9A96] hover:text-white hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm text-[#F6F5F1] leading-relaxed">
                <p>افتح الموقع في متصفح Safari، ثم اتبع الخطوات التالية:</p>
                <p className="rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 py-2 text-xs text-[#DFC89B]">
                  يجب فتح الرابط في متصفح Safari نفسه. المتصفح داخل تطبيقات مثل واتساب وفيسبوك وإنستجرام لا يعرض خيار «إضافة إلى الشاشة الرئيسية» إطلاقًا.
                </p>
                <p>1. اضغط على أيقونة <strong className="text-[#C9A96B]">المشاركة</strong> (<Share2 className="inline w-3.5 h-3.5 mx-1" />).</p>
                <p>2. اختر <strong className="text-[#C9A96B]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</p>
                <p>3. اضغط <strong className="text-[#C9A96B]">إضافة (Add)</strong>.</p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#F6F5F1] leading-relaxed">
                <p>إذا لم تظهر نافذة التثبيت التلقائية:</p>
                <p>1. افتح الموقع في <strong className="text-[#C9A96B]">Google Chrome</strong>.</p>
                <p>2. اضغط قائمة المتصفح <strong className="text-[#C9A96B]">⋮</strong>.</p>
                <p>3. اختر <strong className="text-[#C9A96B]">تثبيت التطبيق</strong> أو <strong className="text-[#C9A96B]">إضافة إلى الشاشة الرئيسية</strong> إذا ظهر الخيار.</p>
                <p className="text-xs text-[#B7B7B7]">قد تختلف التسمية حسب إصدار المتصفح والجهاز. إذا لم يظهر الخيار، حدّث Chrome وافتح الموقع من جديد.</p>
              </div>
            )}

            <button type="button" onClick={closeGuide} className="mt-5 w-full rounded-xl bg-[#C9A96B] py-2.5 text-sm font-bold text-[#171717] hover:bg-[#d4b679] transition">
              فهمت ذلك
            </button>
          </div>
        </div>
      )}
    </>
  );
};
