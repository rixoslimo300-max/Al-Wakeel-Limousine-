import React from 'react';
import { ArrowLeft, Crown, Plane, Sparkles } from 'lucide-react';
import heroSuvImg from '../assets/images/hero_soueast_s07.webp';
import heroSuvSmImg from '../assets/images/hero_soueast_s07_sm.webp';
import { HOME_SEO } from '../data/seoCatalog';

interface HeroProps {
  onOpenBooking: () => void;
  onNavigateServices: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking, onNavigateServices }) => (
  <section className="aw-home-hero" aria-labelledby="welcome-title">
    <div className="aw-home-hero-media" aria-hidden="true">
      <picture>
        <source media="(max-width: 1023px)" srcSet={heroSuvSmImg} />
        <img src={heroSuvImg} alt="" width={1440} height={900} loading="eager" decoding="async" fetchPriority="high" />
      </picture>
      <div className="aw-home-hero-vignette" />
    </div>
    <div className="aw-home-hero-inner">
      <div className="aw-home-hero-copy">
        <div className="aw-home-hero-brand">
          <img src="/brand-mark.svg?v=20261201" alt="" width="34" height="34" />
          <span>الوكيل لخدمات الليموزين</span>
          <i />
          <small dir="ltr">SINCE 2014</small>
        </div>
        <p className="aw-home-hero-eyebrow" dir="ltr">PRIVATE LIMOUSINE · AIRPORT TRANSFERS · EXECUTIVE MOBILITY</p>
        <h1 id="welcome-title">{HOME_SEO.h1}<span>.</span></h1>
        <p className="aw-home-hero-description">من الإسكندرية إلى مطار برج العرب أو القاهرة أو العلمين، ومن مشاوير المدينة إلى الانتقالات بين المحافظات: سيارة خاصة بفئة تناسب عدد الركاب والحقائب، وسعر المسار المعتمد أو عرض واضح بعد مراجعة التفاصيل، قبل تأكيد الرحلة.</p>
        <div className="aw-home-hero-actions">
          <button type="button" onClick={onOpenBooking} className="aw-home-hero-primary">ابدأ حجز رحلتك <ArrowLeft aria-hidden="true" size={18} /></button>
          <button type="button" onClick={onNavigateServices} className="aw-home-hero-secondary">قارن فئات السيارات</button>
        </div>
        <div className="aw-home-hero-proof">
          <div><Plane aria-hidden="true" /><span>ليموزين المطارات من الإسكندرية</span></div>
          <div><Crown aria-hidden="true" /><span>سيدان وبريميوم وميني فان وفان</span></div>
          <div><Sparkles aria-hidden="true" /><span>خبرة منذ 2014</span></div>
        </div>
      </div>
      <div className="aw-home-hero-visual-note" dir="ltr"><span>AL WAKEEL</span><i /> EXECUTIVE MOBILITY</div>
    </div>
    <div className="aw-home-hero-bottomline" />
  </section>
);
