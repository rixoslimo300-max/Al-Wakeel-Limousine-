import React from 'react';
import { Service, PricingRule } from '../types';
import { MapPin, ArrowUpLeft, PhoneCall } from 'lucide-react';
import { RevealBlock, LuxuryTiltCard, CinematicSectionIntro } from './MotionCard';

import { resolveRouteDisplayPrice } from '../lib/routeDisplayPrice';
import { CatalogRefreshBar, CatalogRefreshNotice } from './CatalogRefreshNotice';
import { COMPANY_WHATSAPP_NUMBER, COMPANY_WHATSAPP_URL, COMPANY_TEL_HREF } from '../lib/companyContact';

interface DestinationsSectionProps {
  services: Service[];
  pricingRules: PricingRule[];
  isCatalogLoading?: boolean;
  isCatalogRefreshing?: boolean;
  onSelectDestination: (origin: string, destination: string) => void;
  onOpenBooking: () => void;
}

interface DestinationItem {
  id: string;
  titleAr: string;
  subtitleAr: string;
  origin: string;
  destination: string;
  serviceId: string;
  href: string;
}

const CORE_DESTINATIONS: DestinationItem[] = [
  {
    id: 'dest-borg',
    titleAr: 'مطار برج العرب · مطار الإسكندرية الدولي',
    subtitleAr: 'تستخدم وزارة الطيران اسم مطار الإسكندرية الدولي، بينما يبحث عنه كثير من المسافرين باسم مطار برج العرب. راجع اسم المطار ورمزه في التذكرة قبل طلب التوصيل أو الاستقبال.',
    href: '/destinations/alexandria-borg-el-arab-airport/',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب (مطار الإسكندرية الدولي)',
    serviceId: 'borg-el-arab-airport',
  },
  {
    id: 'dest-cairo',
    titleAr: 'مطار القاهرة الدولي',
    subtitleAr: 'المطار يضم ثلاثة مبانٍ رئيسية للركاب؛ رقم المبنى وشركة الطيران يساعدان في تحديد نقطة الاستقبال بدقة.',
    href: '/destinations/alexandria-cairo-airport/',
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    serviceId: 'cairo-airport',
  },
  {
    id: 'dest-sphinx',
    titleAr: 'مطار سفنكس الدولي · SPX',
    subtitleAr: 'يقع عند الكيلو 45 على طريق القاهرة–الإسكندرية الصحراوي، ويخدم غرب الجيزة ومنطقة الأهرامات والمتحف الكبير.',
    href: '/destinations/alexandria-sphinx-airport/',
    origin: 'الإسكندرية',
    destination: 'مطار سفنكس الدولي',
    serviceId: 'sphinx-airport',
  },
  {
    id: 'dest-alamein-airport',
    titleAr: 'مطار العلمين الدولي · الضبعة · DBB',
    subtitleAr: 'المطار يقع في مدينة الضبعة بمحافظة مطروح. حدّد هل وجهتك المطار نفسه أم مدينة أو منتجعًا آخر على الساحل.',
    href: '/destinations/alexandria-alamein-airport/',
    origin: 'الإسكندرية',
    destination: 'مطار العلمين الدولي (DBB)',
    serviceId: 'el-alamein-airport',
  },
  {
    id: 'dest-coast',
    titleAr: 'الساحل الشمالي · مارينا والعلمين',
    subtitleAr: 'الساحل مش عنوانًا واحدًا؛ اسم القرية والبوابة والمرحلة يحددون نقطة الوصول التي يُبنى عليها عرض السعر.',
    href: '/destinations/alexandria-north-coast-marina/',
    origin: 'الإسكندرية',
    destination: 'الساحل الشمالي / مارينا',
    serviceId: 'north-coast',
  },
];


export const DestinationsSection: React.FC<DestinationsSectionProps> = ({
  pricingRules,
  isCatalogLoading = false,
  isCatalogRefreshing = false,
  onSelectDestination,
  onOpenBooking,
}) => {
  const isCatalogSyncBusy = isCatalogRefreshing || isCatalogLoading;
  return (
    <>
      {/* Core Destinations & Service Areas */}
      <section className="section-shell aw-editorial-section aw-editorial-paper bg-[#252525]/60 border-t border-[#C9A96B]/15 text-[#F6F5F1]" id="destinations">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-8">
            <CinematicSectionIntro className="space-y-2 max-w-2xl text-right">
              <div className="flex items-center gap-2 text-[#C9A96B] font-label">
                <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
                <span>نطاق التغطية والمسارات</span>
              </div>
              <h2 className="font-section-heading text-white">
                وجهات الليموزين من الإسكندرية إلى المطارات والساحل الشمالي
              </h2>
              <p className="font-body text-[#9A9A96]">
                اختيار اسم الوجهة وحده لا يكفي دائمًا: مطار القاهرة له مبانٍ متعددة، وسفنكس يختلف عن مطار القاهرة، ومطار العلمين هو مطار الضبعة، والساحل يحتاج اسم القرية والبوابة. افتح دليل وجهتك لتعرف البيانات التي تجعل طلبك واضحًا من البداية. وإذا كانت وجهتك عنوانًا داخل القاهرة أو الجيزة وليست المطار، راجع <a href="/destinations/alexandria-cairo-city/">دليل السيارة الخاصة من الإسكندرية إلى القاهرة</a>.
              </p>
            </CinematicSectionIntro>
            <CatalogRefreshNotice
              isLoading={isCatalogLoading}
              isRefreshing={isCatalogRefreshing}
              loadingLabel="جاري مزامنة الوجهات والأسعار..."
              refreshingLabel="جاري تحديث الوجهات والأسعار..."
              className="shrink-0"
            />
          </div>

          <CatalogRefreshBar active={isCatalogSyncBusy} className="mb-5" />

          <p className="mb-4 text-sm">
            <a href="/destinations/" className="inline-flex items-center gap-1.5 text-[#C9A96B] hover:text-[#DFC89B] underline-offset-4 hover:underline">
              قارن تفاصيل الوجهات قبل الحجز
            </a>
          </p>

          <div
            aria-busy={isCatalogSyncBusy}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5"
          >
            {CORE_DESTINATIONS.map((dest, idx) => {
              const referencePrice = resolveRouteDisplayPrice(dest.origin, dest.destination, 'sedan_comfort', pricingRules);
              return (
                <RevealBlock key={dest.id} delayMs={idx * 60} className="h-full">
                  <LuxuryTiltCard
                    enableTilt={false}
                    className="aw-editorial-card h-full bg-[#171717] border border-[#C9A96B]/20 hover:border-[#C9A96B]/60 rounded-2xl p-5 flex flex-col justify-between gap-4 text-right"
                  >
                    <a
                      href={dest.href}
                      aria-label={`اقرأ دليل ${dest.titleAr}`}
                      className="flex flex-1 flex-col justify-between gap-4 rounded-xl outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C9A96B]"
                    >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-9 h-9 rounded-xl bg-[#252525] border border-[#C9A96B]/25 flex items-center justify-center text-[#C9A96B] shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        {referencePrice !== null ? (
                          <span
                            className={`font-label text-[#C9A96B] tabular-nums transition-opacity duration-300 ${
                              isCatalogRefreshing ? 'opacity-55' : 'opacity-100'
                            }`}
                          >
                            سيدان من {referencePrice.toLocaleString('en-US')} ج.م
                          </span>
                        ) : (
                          <span
                            className={`font-label text-[#B7B7B7] transition-opacity duration-300 ${
                              isCatalogRefreshing ? 'opacity-55' : 'opacity-100'
                            }`}
                          >
                            عرض سعر خاص
                          </span>
                        )}
                      </div>

                      <h3 className="font-card-heading text-white">{dest.titleAr}</h3>
                      <p className="font-sub text-[#9A9A96]">{dest.subtitleAr}</p>
                    </div>
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[#DFC89B]">
                      اقرأ دليل الوجهة
                      <ArrowUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onSelectDestination(dest.origin, dest.destination)}
                      className="aw-primary-action w-full min-h-[44px] px-4 py-2.5 rounded-lg flex items-center justify-between text-xs sm:text-sm font-bold transition-all"
                    >
                      <span>احجز هذه الوجهة</span>
                      <ArrowUpLeft className="w-4 h-4 shrink-0" />
                    </button>
                  </LuxuryTiltCard>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion Section */}
      <section id="final-booking" className="section-shell aw-editorial-section aw-editorial-dark bg-[#171717] border-t border-[#C9A96B]/15 text-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
          <RevealBlock>
            <div className="bg-[#252525] border border-[#C9A96B]/30 rounded-2xl sm:rounded-3xl p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
              <div className="space-y-3 max-w-2xl text-right">
                <div className="flex items-center gap-2 text-[#C9A96B] font-label">
                  <span className="w-5 h-px bg-[#C9A96B]/70 shrink-0" aria-hidden="true" />
                  <span>مكتب الحجز والتنسيق التنفيذي</span>
                </div>
                <h2 className="font-section-heading text-white">
                  حدّد وجهتك، وابدأ ترتيب انتقالك الخاص من الإسكندرية.
                </h2>
                <p className="font-body text-[#9A9A96]">
                  أدخل نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب. راجع السعر المعتمد أو اطلب عرض سعر، ثم أرسل طلبك بعد مراجعة التفاصيل؛ دون دفع إلكتروني مسبق.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 lg:min-w-[240px]">
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="aw-premium-cta w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold text-sm sm:text-base shadow-lg shadow-black/25 transition-all active:scale-[0.98]"
                >
                  احجز رحلتك الآن
                </button>
                <a
                  href={COMPANY_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#171717] hover:bg-[#101010] border border-[#C9A96B]/35 text-[#F6F5F1] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-[#C9A96B] shrink-0" aria-hidden="true">
                    <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5.016l-1.406 5.141 5.266-1.375c1.484.813 3.141 1.234 4.766 1.234 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.531-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.5.125.688-.094.188-.219.797-.938 1.016-1.25.219-.313.422-.266.719-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.359.078.125.078.734-.172 1.438z" />
                  </svg>
                  <span>تواصل معنا عبر واتساب</span>
                </a>
                <a
                  href={COMPANY_TEL_HREF}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl text-[#B7B7B7] hover:text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#C9A96B] shrink-0" />
                  <span dir="ltr" className="font-latin tabular-nums">{COMPANY_WHATSAPP_NUMBER}</span>
                </a>
              </div>
            </div>
          </RevealBlock>
        </div>
      </section>
    </>
  );
};
