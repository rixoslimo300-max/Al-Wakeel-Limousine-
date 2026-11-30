import React from 'react';
import { ArrowLeft, Crown } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => {
  return (
    <section className="relative bg-[#101010] text-[#F6F5F1] overflow-hidden">
      {/* MOBILE & TABLET COMPOSITION */}
      <div className="lg:hidden relative z-10">
        <div className="aw-hero-media relative w-full aspect-[16/10] overflow-hidden bg-[#101010]">
          <picture>
            <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
            <img
              src={heroSuvImg}
              alt="سيارة تمثيلية فاخرة لفئة بريميوم أمام المطار عند الغروب"
              width={800}
              height={500}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover object-[66%_52%] sm:object-[62%_50%]"
            />
          </picture>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#111111] via-[#111111]/45 to-transparent" />
        </div>

        <div className="aw-hero-copy max-w-3xl mx-auto px-5 pt-5 pb-9 sm:px-6 sm:pt-6 sm:pb-11 text-right space-y-4">
          <div className="aw-hero-kicker flex items-center gap-2.5 font-label">
            <Crown aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>الوكيل لخدمات الليموزين</span>
          </div>

          <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

          <p className="aw-hero-description font-body max-w-xl">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="aw-hero-actions flex flex-col sm:flex-row gap-3 pt-2">
            <button type="button" onClick={onOpenBooking} className="w-full sm:w-auto min-h-[50px] bg-[#C9A96B] hover:bg-[#DFC89B] text-[#171717] border border-[#DFC89B]/70 shadow-lg font-bold px-6 py-3 rounded-xl flex items-center justify-center gap-2 text-sm sm:text-base">
              <span>احجز رحلتك الآن</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>
            <button type="button" onClick={onNavigateServices} className="w-full sm:w-auto min-h-[50px] bg-[#252525] hover:bg-[#303030] text-[#F6F5F1] border border-[#C9A96B]/35 px-6 py-3 rounded-xl font-medium text-sm sm:text-base">
              استكشف فئات الخدمة
            </button>
          </div>
        </div>
      </div>

      {/* DESKTOP COMPOSITION */}
      <div className="hidden lg:flex relative z-10 min-h-[78vh] max-h-[860px] items-center">
        <div className="aw-hero-media absolute inset-0 z-0 overflow-hidden bg-[#101010]">
          <img
            src={heroSuvImg}
            alt="سيارة تمثيلية فاخرة لفئة بريميوم أمام صالة المطار عند الغروب"
            width={1440}
            height={900}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-cover object-[72%_54%]"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#101010]/95 via-[#101010]/62 via-38% to-transparent to-68%" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#111111] via-[#111111]/35 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-8 py-24 flex justify-end">
          <div className="aw-hero-copy w-full max-w-[470px] xl:max-w-[510px] text-right space-y-6">
            <div className="aw-hero-kicker flex items-center gap-3 font-label">
              <Crown aria-hidden="true" className="w-5 h-5 shrink-0" />
              <span>الوكيل لخدمات الليموزين</span>
            </div>

            <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

            <p className="aw-hero-description font-body leading-relaxed">
              من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
            </p>

            <div className="aw-hero-actions flex flex-wrap items-center gap-3.5 pt-2">
              <button type="button" onClick={onOpenBooking} className="min-h-[52px] bg-[#C9A96B] hover:bg-[#DFC89B] text-[#171717] border border-[#DFC89B]/70 shadow-lg px-7 py-3 rounded-xl font-bold flex items-center gap-2 text-sm xl:text-base whitespace-nowrap">
                <span>احجز رحلتك الآن</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
              <button type="button" onClick={onNavigateServices} className="min-h-[52px] bg-[#252525] hover:bg-[#303030] text-[#F6F5F1] border border-[#C9A96B]/35 px-7 py-3 rounded-xl font-medium text-sm xl:text-base whitespace-nowrap">
                استكشف فئات الخدمة
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
