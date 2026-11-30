import React from 'react';
import { ArrowLeft, Crown, Plane, ShieldCheck, Sparkles } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => {
  return (
    <section className="aw-royal-welcome relative isolate overflow-hidden bg-[#101010] text-[#F6F5F1]" aria-labelledby="welcome-title">
      <picture className="relative z-0 block aspect-video w-full overflow-hidden bg-[#171717]">
        <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
        <img
          src={heroSuvImg}
          alt="سيارة تمثيلية لفئة بريميوم أمام المطار عند الغروب"
          width={1440}
          height={900}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      </picture>

      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 aspect-video bg-[linear-gradient(0deg,rgba(16,16,16,.76)_0%,rgba(16,16,16,.28)_48%,rgba(16,16,16,.06)_100%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 aspect-video bg-[radial-gradient(ellipse_at_12%_78%,rgba(201,169,107,.15),transparent_40%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-5 z-20 aspect-video border border-[#DFC89B]/25 sm:inset-x-7 sm:top-7 lg:inset-x-9 lg:top-9">
        <span className="absolute -top-px right-0 h-12 w-12 border-r border-t border-[#DFC89B]/80" />
        <span className="absolute -bottom-px left-0 h-12 w-12 border-b border-l border-[#DFC89B]/80" />
      </div>

      <div className="relative z-30 mx-auto flex w-full max-w-7xl flex-col justify-center bg-[#101010] px-7 py-9 sm:px-10 sm:py-12 lg:px-16 lg:py-14">
        <div className="max-w-[620px] text-right">
          <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-[#C9A96B]/40 bg-[#171717]/75 px-4 py-2 text-[#DFC89B] shadow-lg backdrop-blur-md">
            <Crown className="h-4 w-4" aria-hidden="true" />
            <span className="font-label tracking-wide">الوكيل لخدمات الليموزين</span>
            <span className="h-1 w-1 rounded-full bg-[#C9A96B]" />
            <span className="font-latin text-[10px] tracking-[.18em]" dir="ltr">SINCE 2014</span>
          </div>

          <p className="mb-3 text-xs font-semibold tracking-[.22em] text-[#DFC89B] sm:text-sm">A MORE DISTINGUISHED WAY TO ARRIVE</p>
          <h1 id="welcome-title" className="text-balance text-[clamp(2.2rem,7vw,4.8rem)] font-bold leading-[1.25] text-[#F6F5F1] drop-shadow-2xl">
            تنقّل يليق <span className="block text-[#DFC89B]">بوجهتك.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-8 text-[#F6F5F1]/90 sm:text-base sm:leading-9">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، اختر فئة الليموزين المناسبة لعدد الركاب والحقائب، وراجع السعر المعتمد أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-start">
            <button type="button" onClick={onOpenBooking} className="group inline-flex min-h-[54px] items-center justify-center gap-3 rounded-xl bg-gradient-to-br from-[#E1C995] via-[#C9A96B] to-[#A98445] px-7 text-sm font-bold text-[#171717] shadow-[0_12px_34px_rgba(0,0,0,.4)] transition duration-300 hover:-translate-y-1 hover:brightness-110 active:translate-y-0 sm:text-base">
              ابدأ حجز رحلتك
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            </button>
            <button type="button" onClick={onNavigateServices} className="inline-flex min-h-[54px] items-center justify-center rounded-xl border border-[#DFC89B]/60 bg-[#171717]/75 px-7 text-sm font-semibold text-[#F6F5F1] shadow-lg backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-[#DFC89B] hover:bg-[#242424]/90 sm:text-base">
              اكتشف فئات الخدمة
            </button>
          </div>

          <div className="mt-9 grid max-w-xl grid-cols-3 divide-x divide-x-reverse divide-[#DFC89B]/25 border-t border-[#DFC89B]/25 pt-5 text-right">
            <div className="px-3 first:pr-0">
              <Plane className="mb-2 h-4 w-4 text-[#DFC89B]" />
              <p className="text-[11px] font-semibold text-[#F6F5F1] sm:text-xs">تنقل للمطارات</p>
            </div>
            <div className="px-3">
              <ShieldCheck className="mb-2 h-4 w-4 text-[#DFC89B]" />
              <p className="text-[11px] font-semibold text-[#F6F5F1] sm:text-xs">خدمة خاصة</p>
            </div>
            <div className="px-3 pl-0">
              <Sparkles className="mb-2 h-4 w-4 text-[#DFC89B]" />
              <p className="text-[11px] font-semibold text-[#F6F5F1] sm:text-xs">فئات منتقاة</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
