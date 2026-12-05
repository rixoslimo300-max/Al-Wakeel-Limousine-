import React from 'react';
import { ArrowLeft, Crown, Plane, Sparkles } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => (
  <section className="aw-royal-welcome aw-signature-hero relative isolate overflow-hidden text-[#F3F0E8]" aria-labelledby="welcome-title">
    <div className="aw-signature-orbit" aria-hidden="true" />
    <div className="aw-signature-layout mx-auto grid w-full max-w-[1440px] items-center gap-0 px-0 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:px-10 xl:px-14">
      <div className="aw-signature-visual relative order-1 min-w-0 lg:order-2">
        <picture className="aw-signature-picture block w-full">
          <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
          <img src={heroSuvImg} alt="مشهد تمثيلي لفئة الليموزين التنفيذي من الوكيل" width={1440} height={900} loading="eager" decoding="async" fetchPriority="high" className="aw-signature-image block h-full w-full object-cover" />
        </picture>
        <div className="aw-signature-image-shade" aria-hidden="true" />
        <div className="aw-signature-image-index" aria-hidden="true"><span className="font-latin">01 / 04</span><span className="aw-signature-index-line" /><span>تجربة انتقال مختلفة</span></div>
        <div className="aw-signature-image-caption" dir="ltr">AL WAKEEL <span>—</span> EXECUTIVE MOBILITY</div>
      </div>
      <div className="aw-signature-copy relative order-2 mx-auto w-full max-w-[650px] px-5 pb-9 pt-5 text-right sm:px-8 sm:pb-12 lg:px-0 lg:py-20">
        <div className="aw-signature-kicker mb-5 flex items-center gap-3 text-[#D6C19A]">
          <span className="aw-signature-kicker-mark overflow-hidden border-0 bg-transparent"><img src="/brand-emblem.png?v=20261201" alt="" width="30" height="30" className="h-full w-full rounded-full object-contain" /></span>
          <span className="text-[11px] font-semibold tracking-[.04em] sm:text-xs">الوكيل لخدمات الليموزين</span>
          <span className="h-px w-9 bg-[#D6C19A]/60" />
          <span className="font-latin text-[9px] tracking-[.2em]" dir="ltr">SINCE 2014</span>
        </div>
        <p className="aw-signature-eyebrow mb-3 font-latin text-[9px] font-semibold tracking-[.28em] text-[#D6C19A]/80 sm:text-[10px]" dir="ltr">THE ART OF ARRIVING</p>
        <h1 id="welcome-title" className="aw-signature-title text-balance text-[clamp(2.15rem,6vw,4.7rem)] font-semibold leading-[1.3] text-[#F3F0E8]">الوصول… <span>له أسلوبه.</span></h1>
        <p className="aw-signature-description mt-4 max-w-[570px] text-[13px] leading-[2.05] text-[#D0CEC7] sm:mt-6 sm:text-base">انتقالات خاصة من الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين الدولي (DBB)، وإلى الساحل الشمالي. اختر فئة تناسب عدد الركاب والحقائب، وراجع السعر المعتمد أو اطلب عرض سعر قبل إرسال الحجز.</p>
        <div className="aw-signature-actions mt-6 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:justify-start sm:mt-8">
          <button type="button" onClick={onOpenBooking} className="aw-signature-primary group inline-flex min-h-[54px] items-center justify-center gap-4 px-7 text-sm font-bold">ابدأ حجز رحلتك<ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" /></button>
          <button type="button" onClick={onNavigateServices} className="aw-signature-primary aw-signature-secondary inline-flex min-h-[54px] items-center justify-center gap-3 px-6 text-sm font-semibold">اكتشف فئات الخدمة<span className="h-px w-6 bg-[#D6C19A]/70" aria-hidden="true" /></button>
        </div>
        <div className="aw-signature-proof mt-8 grid grid-cols-3 border-t border-white/10 pt-5 sm:mt-10 sm:pt-6">
          <div className="aw-signature-proof-item"><Plane className="mb-2 h-[17px] w-[17px] text-[#D6C19A]" aria-hidden="true" /><span>انتقالات المطارات</span></div>
          <div className="aw-signature-proof-item"><Crown className="mb-2 h-[17px] w-[17px] text-[#D6C19A]" aria-hidden="true" /><span>فئات ليموزين منتقاة</span></div>
          <div className="aw-signature-proof-item"><Sparkles className="mb-2 h-[17px] w-[17px] text-[#D6C19A]" aria-hidden="true" /><span>منذ عام 2014</span></div>
        </div>
      </div>
    </div>
    <div className="aw-signature-bottom-rule" aria-hidden="true" />
  </section>
);
