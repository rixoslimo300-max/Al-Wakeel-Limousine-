import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [heroReady, setHeroReady] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setHeroReady(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Subtle GPU-composited desktop scroll parallax
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (imageRef.current) {
          const offset = Math.min(window.scrollY * 0.08, 32);
          imageRef.current.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.03)`;
        }
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="aw-royal-welcome relative bg-[#101010] text-[#F6F5F1] overflow-hidden">
      <div aria-hidden="true" className="aw-royal-frame" />

      {/* MOBILE & TABLET: image first, concise copy and actions below */}
      <div className="lg:hidden relative z-10">
        <div className="aw-royal-media relative w-full aspect-[16/10] overflow-hidden bg-[#0B1522]">
          <picture>
            <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
            <img
              src={heroSuvImg}
              alt="سيارة تمثيلية لفئة بريميوم أمام المطار عند الغروب"
              width={800}
              height={500}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className={`w-full h-full object-cover object-[66%_52%] sm:object-[62%_50%] transition-all duration-700 ease-out ${heroReady ? 'opacity-100 scale-100' : 'opacity-90 scale-[1.03]'}`}
            />
          </picture>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#101010] via-[#101010]/45 to-transparent" />
          <div aria-hidden="true" className="aw-royal-image-caption">AL WAKEEL <span>•</span> LIMOUSINE</div>
        </div>

        <div className="aw-royal-copy max-w-3xl mx-auto px-5 pt-5 pb-9 sm:px-6 sm:pt-6 sm:pb-11 text-right space-y-4">
          <div className="aw-royal-kicker flex items-center gap-2.5 text-[#D8B879] font-label">
            <Crown aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>الوكيل لخدمات الليموزين</span>
            <span className="aw-royal-kicker-line" aria-hidden="true" />
          </div>

          <h1 className="aw-royal-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

          <p className="aw-royal-description font-body max-w-xl">
            من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenBooking}
              className="aw-royal-primary w-full sm:w-auto min-h-[50px] font-bold px-6 py-3 rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              <span>احجز رحلتك الآن</span>
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onNavigateServices}
              className="aw-royal-secondary w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-xl font-medium transition-all text-sm sm:text-base"
            >
              استكشف فئات الخدمة
            </button>
          </div>
          <div className="aw-royal-signature" aria-hidden="true"><span /> تجربة تنقّل بتفاصيل منتقاة <span /></div>
        </div>
      </div>

      {/* DESKTOP: cinematic vehicle image with restrained editorial framing */}
      <div className="hidden lg:flex relative z-10 min-h-[78vh] max-h-[860px] items-center">
        <div className="absolute inset-0 z-0 overflow-hidden bg-[#0B1522]">
          <img
            ref={imageRef}
            src={heroSuvImg}
            alt="سيارة تمثيلية لفئة بريميوم أمام صالة المطار عند الغروب"
            width={1440}
            height={900}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className={`w-full h-full object-cover object-[72%_54%] transition-opacity duration-700 ease-out will-change-transform ${heroReady ? 'opacity-100' : 'opacity-85'}`}
            style={{ transform: 'translate3d(0, 0, 0) scale(1.03)' }}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#101010]/95 via-[#101010]/62 via-38% to-transparent to-68%" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#101010] via-[#101010]/35 to-transparent" />
          <div aria-hidden="true" className="aw-royal-image-caption">AL WAKEEL <span>•</span> LIMOUSINE</div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto w-full px-8 py-24 flex justify-end">
          <div className="aw-royal-copy w-full max-w-[470px] xl:max-w-[510px] text-right space-y-6">
            <div className="aw-royal-kicker flex items-center gap-3 text-[#D8B879] font-label">
              <Crown aria-hidden="true" className="w-5 h-5 shrink-0" />
              <span>الوكيل لخدمات الليموزين</span>
              <span className="aw-royal-kicker-line" aria-hidden="true" />
            </div>

            <h1 className="aw-royal-title font-hero text-white">تنقّل يليق بوجهتك.</h1>

            <p className="aw-royal-description font-body leading-relaxed">
              من الإسكندرية إلى المطارات والوجهات التي تهمك، تبدأ الرحلة باختيار فئة الليموزين المناسبة لعدد الركاب والحقائب. راجع السعر المعروض للمسارات المعتمدة، أو اطلب عرض سعر لرحلتك الخاصة.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onOpenBooking}
                className="aw-royal-primary min-h-[52px] px-7 py-3 rounded-xl font-bold transition-all active:scale-[0.98] flex items-center gap-2 text-sm xl:text-base whitespace-nowrap"
              >
                <span>احجز رحلتك الآن</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onNavigateServices}
                className="aw-royal-secondary min-h-[52px] px-7 py-3 rounded-xl font-medium transition-all text-sm xl:text-base whitespace-nowrap"
              >
                استكشف فئات الخدمة
              </button>
            </div>
            <div className="aw-royal-signature" aria-hidden="true"><span /> تجربة تنقّل بتفاصيل منتقاة <span /></div>
          </div>
        </div>
      </div>
    </section>
  );
};
