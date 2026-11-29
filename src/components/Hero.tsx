import React from 'react';
import { ArrowLeft } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => {

  return (
    <section className="aw-cinematic-hero relative bg-[#171717] text-[#F6F5F1] overflow-hidden">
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
              className="aw-hero-image-enter w-full h-full object-cover object-[66%_52%] sm:object-[62%_50%]"
            />
          </picture>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#171717] via-[#171717]/45 to-transparent" />
        </div>

        <div className="aw-hero-copy max-w-3xl mx-auto px-5 pt-3 pb-8 sm:px-6 sm:pt-4 sm:pb-10 text-right space-y-4">
          <div className="aw-hero-kicker flex items-center gap-2.5 text-[#C9A96B] font-label">
            <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
            <span>الوكيل لخدمات الليموزين</span>
          </div>

          <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

          <p className="aw-hero-description font-body text-[#F6F5F1]/85 max-w-xl">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="aw-hero-actions flex flex-col sm:flex-row gap-3 pt-1">
            <button type="button" onClick={onOpenBooking} className="aw-premium-cta w-full sm:w-auto min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-6 py-3 rounded-xl shadow-lg shadow-black/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm sm:text-base">
              <span>احجز رحلتك الآن</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>
            <button type="button" onClick={onNavigateServices} className="w-full sm:w-auto min-h-[48px] bg-[#252525] hover:bg-[#303030] text-[#F6F5F1] border border-[#C9A96B]/35 hover:border-[#C9A96B]/70 px-6 py-3 rounded-xl font-medium transition-colors text-sm sm:text-base">
              استكشف فئات الخدمة
            </button>
          </div>
        </div>
      </div>

      {/* DESKTOP CINEMATIC COMPOSITION */}
      <div className="hidden lg:flex relative z-10 min-h-[78vh] max-h-[820px] items-center">
        <div className="aw-hero-media absolute inset-0 z-0 overflow-hidden bg-[#101010]">
          <img
            src={heroSuvImg}
            alt="سيارة تمثيلية فاخرة لفئة بريميوم أمام صالة المطار عند الغروب"
            width={1440}
            height={900}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="aw-hero-image-enter w-full h-full object-cover object-[72%_54%] will-change-transform"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#171717]/95 via-[#171717]/55 via-35% to-transparent to-62%" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#171717] via-[#171717]/40 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-8 py-20 flex justify-end">
          <div className="aw-hero-copy w-full max-w-[430px] xl:max-w-[465px] text-right space-y-5">
            <div className="aw-hero-kicker flex items-center gap-2.5 text-[#C9A96B] font-label">
              <span className="w-6 h-px bg-[#C9A96B]/75 shrink-0" aria-hidden="true" />
              <span>الوكيل لخدمات الليموزين</span>
            </div>

            <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

            <p className="aw-hero-description font-body text-[#F6F5F1]/90 leading-relaxed">
              من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
            </p>

            <div className="aw-hero-actions flex flex-wrap items-center gap-3.5 pt-2">
              <button type="button" onClick={onOpenBooking} className="aw-premium-cta min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-6 py-3 rounded-xl shadow-xl shadow-black/30 transition-all active:scale-[0.98] flex items-center gap-2 text-sm xl:text-base whitespace-nowrap">
                <span>احجز رحلتك الآن</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
              <button type="button" onClick={onNavigateServices} className="min-h-[48px] bg-[#171717]/80 backdrop-blur-sm hover:bg-[#252525] text-[#F6F5F1] border border-[#C9A96B]/40 hover:border-[#C9A96B]/80 px-6 py-3 rounded-xl font-medium transition-colors text-sm xl:text-base whitespace-nowrap">
                استكشف فئات الخدمة
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
  return (
    <section className="aw-cinematic-hero relative bg-[#171717] text-[#F6F5F1] overflow-hidden">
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
              className="aw-hero-image-enter w-full h-full object-cover object-[66%_52%] sm:object-[62%_50%]"
            />
          </picture>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#171717] via-[#171717]/45 to-transparent" />
        </div>

        <div className="aw-hero-copy max-w-3xl mx-auto px-5 pt-3 pb-8 sm:px-6 sm:pt-4 sm:pb-10 text-right space-y-4">
          <div className="aw-hero-kicker flex items-center gap-2.5 text-[#C9A96B] font-label">
            <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
            <span>الوكيل لخدمات الليموزين</span>
          </div>

          <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

          <p className="aw-hero-description font-body text-[#F6F5F1]/85 max-w-xl">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="aw-hero-actions flex flex-col sm:flex-row gap-3 pt-1">
            <button type="button" onClick={onOpenBooking} className="aw-premium-cta w-full sm:w-auto min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-6 py-3 rounded-xl shadow-lg shadow-black/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm sm:text-base">
              <span>احجز رحلتك الآن</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>
            <button type="button" onClick={onNavigateServices} className="w-full sm:w-auto min-h-[48px] bg-[#252525] hover:bg-[#303030] text-[#F6F5F1] border border-[#C9A96B]/35 hover:border-[#C9A96B]/70 px-6 py-3 rounded-xl font-medium transition-colors text-sm sm:text-base">
              استكشف فئات الخدمة
            </button>
          </div>
        </div>
      </div>

      {/* DESKTOP CINEMATIC COMPOSITION */}
      <div className="hidden lg:flex relative z-10 min-h-[78vh] max-h-[820px] items-center">
        <div className="aw-hero-media absolute inset-0 z-0 overflow-hidden bg-[#101010]">
          <img
            src={heroSuvImg}
            alt="سيارة تمثيلية فاخرة لفئة بريميوم أمام صالة المطار عند الغروب"
            width={1440}
            height={900}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="aw-hero-image-enter w-full h-full object-cover object-[72%_54%] will-change-transform"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#171717]/95 via-[#171717]/55 via-35% to-transparent to-62%" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#171717] via-[#171717]/40 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-8 py-20 flex justify-end">
          <div className="aw-hero-copy w-full max-w-[430px] xl:max-w-[465px] text-right space-y-5">
            <div className="aw-hero-kicker flex items-center gap-2.5 text-[#C9A96B] font-label">
              <span className="w-6 h-px bg-[#C9A96B]/75 shrink-0" aria-hidden="true" />
              <span>الوكيل لخدمات الليموزين</span>
            </div>

            <h1 className="aw-hero-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

            <p className="aw-hero-description font-body text-[#F6F5F1]/90 leading-relaxed">
              من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
            </p>

            <div className="aw-hero-actions flex flex-wrap items-center gap-3.5 pt-2">
              <button type="button" onClick={onOpenBooking} className="aw-premium-cta min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-6 py-3 rounded-xl shadow-xl shadow-black/30 transition-all active:scale-[0.98] flex items-center gap-2 text-sm xl:text-base whitespace-nowrap">
                <span>احجز رحلتك الآن</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
              <button type="button" onClick={onNavigateServices} className="min-h-[48px] bg-[#171717]/80 backdrop-blur-sm hover:bg-[#252525] text-[#F6F5F1] border border-[#C9A96B]/40 hover:border-[#C9A96B]/80 px-6 py-3 rounded-xl font-medium transition-colors text-sm xl:text-base whitespace-nowrap">
                استكشف فئات الخدمة
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
