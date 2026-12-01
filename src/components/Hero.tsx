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
    <section
      className="aw-royal-welcome relative isolate overflow-hidden bg-[#101010] text-[#F6F5F1]"
      aria-labelledby="welcome-title"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-0 px-4 pb-9 pt-4 sm:px-6 sm:pb-12 sm:pt-6 lg:grid-cols-[1.04fr_.96fr] lg:gap-12 lg:px-8 lg:py-14">
        <div className="aw-hero-media relative order-1 mx-auto w-full max-w-3xl overflow-hidden rounded-[1.35rem] border border-[#C9A96B]/25 bg-[#171717] shadow-[0_24px_70px_rgba(0,0,0,.42)] lg:order-2 lg:rounded-[1.8rem]">
          <picture className="block h-[clamp(185px,54vw,270px)] w-full lg:h-[clamp(360px,39vw,500px)]">
            <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
            <img
              src={heroSuvImg}
              alt="سيارة تمثيلية لفئة بريميوم أمام المطار عند الغروب"
              width={1440}
              height={900}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-full w-full object-cover object-center"
            />
          </picture>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(12,12,12,.72),transparent_48%),linear-gradient(115deg,rgba(201,169,107,.08),transparent_55%)]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[1rem] border border-[#DFC89B]/25 sm:inset-4 sm:rounded-[1.35rem]">
            <span className="absolute -right-px -top-px h-8 w-8 border-r border-t border-[#DFC89B]/80 sm:h-11 sm:w-11" />
            <span className="absolute -bottom-px -left-px h-8 w-8 border-b border-l border-[#DFC89B]/80 sm:h-11 sm:w-11" />
          </div>
          <div className="absolute bottom-5 left-5 z-10 flex items-center gap-2 text-[9px] font-semibold tracking-[.2em] text-[#F6EBD5] sm:bottom-7 sm:left-7 sm:text-[10px]" dir="ltr">
            <span className="h-px w-7 bg-[#C9A96B]" />
            AL WAKEEL · SINCE 2014
          </div>
        </div>

        <div className="aw-hero-copy relative order-2 mx-auto w-full max-w-[590px] pt-7 text-right lg:order-1 lg:pt-0">
          <div className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#C9A96B]/35 bg-[#1A1A1A] px-3.5 py-2 text-[#DFC89B] sm:mb-6 sm:px-4">
            <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-label">الوكيل لخدمات الليموزين</span>
            <span className="h-1 w-1 shrink-0 rounded-full bg-[#C9A96B]" />
            <span className="font-latin text-[10px] tracking-[.16em]" dir="ltr">SINCE 2014</span>
          </div>

          <p className="mb-2 text-[10px] font-semibold tracking-[.18em] text-[#C9A96B] sm:text-xs" dir="ltr">
            A MORE DISTINGUISHED WAY TO ARRIVE
          </p>
          <h1 id="welcome-title" className="text-balance text-[clamp(2rem,6.4vw,4.35rem)] font-bold leading-[1.28] text-[#F6F5F1]">
            تنقّل يليق <span className="text-[#DFC89B]">بوجهتك.</span>
          </h1>
          <p className="mt-3 max-w-xl text-[13px] leading-[1.95] text-[#D2D0C9] sm:mt-5 sm:text-base sm:leading-[2.05]">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، اختر فئة الليموزين المناسبة لعدد الركاب والحقائب، وراجع السعر المعتمد أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:justify-start sm:mt-7 sm:gap-3">
            <button
              type="button"
              onClick={onOpenBooking}
              className="group inline-flex min-h-[50px] items-center justify-center gap-3 rounded-xl border border-[#F0D9A7]/70 bg-gradient-to-br from-[#E1C995] via-[#C9A96B] to-[#A98445] px-6 text-sm font-bold text-[#171717] shadow-[0_10px_28px_rgba(0,0,0,.3)] transition duration-300 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 sm:min-h-[54px] sm:px-7 sm:text-base"
            >
              ابدأ حجز رحلتك
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            </button>
            <button
              type="button"
              onClick={onNavigateServices}
              className="inline-flex min-h-[50px] items-center justify-center rounded-xl border border-[#DFC89B]/45 bg-[#1A1A1A] px-6 text-sm font-semibold text-[#F6F5F1] transition duration-300 hover:border-[#DFC89B]/80 hover:bg-[#242424] sm:min-h-[54px] sm:px-7 sm:text-base"
            >
              اكتشف فئات الخدمة
            </button>
          </div>

          <div className="mt-6 grid max-w-xl grid-cols-3 divide-x divide-x-reverse divide-[#DFC89B]/20 border-t border-[#DFC89B]/20 pt-4 text-right sm:mt-8 sm:pt-5">
            <div className="px-2 first:pr-0 sm:px-3">
              <Plane className="mb-2 h-4 w-4 text-[#DFC89B]" aria-hidden="true" />
              <p className="text-[10px] font-semibold text-[#E8E5DC] sm:text-xs">تنقل للمطارات</p>
            </div>
            <div className="px-2 sm:px-3">
              <ShieldCheck className="mb-2 h-4 w-4 text-[#DFC89B]" aria-hidden="true" />
              <p className="text-[10px] font-semibold text-[#E8E5DC] sm:text-xs">خدمة خاصة</p>
            </div>
            <div className="px-2 pl-0 sm:px-3">
              <Sparkles className="mb-2 h-4 w-4 text-[#DFC89B]" aria-hidden="true" />
              <p className="text-[10px] font-semibold text-[#E8E5DC] sm:text-xs">فئات منتقاة</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
