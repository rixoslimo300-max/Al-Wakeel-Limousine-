import React from 'react';
import { Shield, Phone, MapPin, ArrowUpLeft } from 'lucide-react';
import { COMPANY_ADDRESS_AR, COMPANY_ADDRESS_HISTORY_NOTICE_AR } from '../lib/companyInfo';
import { COMPANY_WHATSAPP_URL, COMPANY_TEL_HREF } from '../lib/companyContact';
import {
  ALL_SERVICE_SLUGS,
  SERVICE_SEO_CATALOG,
  ServiceCategorySlug,
  getServiceCategoryPath,
} from '../data/seoCatalog';
import {
  DESTINATION_HUB_PATH,
  DESTINATION_PAGES,
  DESTINATION_PAGE_SLUGS,
  type DestinationPageSlug,
} from '../data/destinationPages';
import { isPlainLeftClick } from '../lib/linkActivation';

interface FooterProps {
  onNavigate?: (target: 'home' | 'services' | 'daily-rental' | 'fleet' | 'why-al-wakeel' | 'faq' | 'contact' | 'contact-footer' | 'about' | 'vision' | 'privacy-policy' | 'company-policy' | 'profile' | 'my-bookings' | 'admin') => void;
  /** Menu entries that are pages of their own, not home-page sections. */
  onNavigatePage?: (page: 'airport-transfers' | 'services' | 'daily-rental-page' | 'contact-page') => void;
  onOpenBooking?: () => void;
  onOpenCategoryPage?: (slug: ServiceCategorySlug) => void;
  onNavigateDestinationsHub?: () => void;
  onNavigateDestination?: (slug: DestinationPageSlug) => void;
}


export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onNavigatePage,
  onOpenBooking,
  onOpenCategoryPage,
  onNavigateDestinationsHub,
  onNavigateDestination,
}) => {
  const handleNav = (target: Parameters<NonNullable<FooterProps['onNavigate']>>[0]) => {
    onNavigate?.(target);
  };

  // Every entry carries the address it opens, so the links are real links a
  // crawler can follow and a visitor can open in a new tab. Entries that are
  // pages of their own open that page; the rest scroll a home section.
  const quickLinks: Array<{
    label: string;
    target: Parameters<typeof handleNav>[0];
    href: string;
    page?: Parameters<NonNullable<FooterProps['onNavigatePage']>>[0];
  }> = [
    { label: 'الرئيسية', target: 'home', href: '/' },
    { label: 'انتقالات المطارات', target: 'services', href: '/airport-transfers/', page: 'airport-transfers' },
    { label: 'التأجير اليومي', target: 'daily-rental', href: '/daily-rental/', page: 'daily-rental-page' },
    { label: 'فئات الخدمة', target: 'fleet', href: '/services/', page: 'services' },
    { label: 'من نحن', target: 'about', href: '/about/' },
    { label: 'رؤيتنا ورسالتنا', target: 'vision', href: '/vision/' },
    { label: 'الأسئلة الشائعة', target: 'faq', href: '/#faq' },
    { label: 'تواصل معنا', target: 'contact', href: '/contact/', page: 'contact-page' },
    { label: 'سياسات وشروط الخدمة', target: 'company-policy', href: '/company-policy/' },
    { label: 'سياسة الخصوصية', target: 'privacy-policy', href: '/privacy-policy/' },
  ];

  return (
    <footer id="contact-footer" className="bg-[#171717] text-[#F6F5F1] border-t border-[#C9A96B]/20 pt-9 pb-6 sm:pt-12 sm:pb-8">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-x-8 gap-y-9 text-right">
          <section className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/brand-mark.svg?v=20261201"
                alt="شعار الوكيل لخدمات الليموزين"
                width="44"
                height="44"
                className="w-11 h-11 rounded-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,.45)] shrink-0"
              />
              <div className="min-w-0">
                <h3 className="font-card-heading text-white leading-tight">الوكيل لخدمات الليموزين</h3>
                <p className="font-latin text-xs text-[#C9A96B] tracking-wide mt-0.5" dir="ltr">Al Wakeel Limousine · Since 2014</p>
              </div>
            </div>
            <p className="font-sub text-[#A7A6A1] max-w-md leading-7">
              تنقّل خاص من الإسكندرية إلى المطارات والوجهات المختلفة. اختر فئة الخدمة المناسبة لرحلتك، وراجع السعر أو اطلب عرض سعر قبل إرسال الحجز.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenBooking?.()}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C9A96B] to-[#E2CB99] text-[#171717] px-5 py-2.5 text-sm font-bold shadow-lg shadow-black/20 hover:-translate-y-0.5 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2CB99]"
              >
                ابدأ الحجز <ArrowUpLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          <nav aria-label="روابط الموقع" className="lg:col-span-2 space-y-3">
            <h4 className="font-label text-[#D8B879] font-bold">استكشف الموقع</h4>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-2 font-sub text-[#AAA9A4]">
              {quickLinks.map((link) => (
                <li key={link.target}>
                  <a
                    href={link.href}
                    onClick={(event) => {
                      if (!isPlainLeftClick(event)) return;
                      event.preventDefault();
                      if (link.page && onNavigatePage) onNavigatePage(link.page);
                      else handleNav(link.target);
                    }}
                    className="text-right hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#C9A96B] rounded-sm"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="فئات خدمة الليموزين" className="lg:col-span-3 space-y-3">
            <h4 className="font-label text-[#D8B879] font-bold">فئات خدمة الليموزين</h4>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-2 font-sub text-[#AAA9A4]">
              {ALL_SERVICE_SLUGS.map((slug) => {
                const entry = SERVICE_SEO_CATALOG[slug];
                return (
                  <li key={slug}>
                    <a
                      href={getServiceCategoryPath(slug)}
                      onClick={(event) => {
                        if (onOpenCategoryPage) {
                          event.preventDefault();
                          onOpenCategoryPage(slug);
                        }
                      }}
                      className="hover:text-white transition-colors"
                    >
                      {entry.nameAr}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <section className="lg:col-span-3 space-y-3">
            <h4 className="font-label text-[#D8B879] font-bold">تواصل مع المكتب</h4>
            <ul className="space-y-3 font-sub text-[#B9B8B2]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C9A96B] shrink-0 mt-1" aria-hidden="true" />
                <span className="leading-6">{COMPANY_ADDRESS_AR}<span className="block mt-1 text-xs text-[#8F8E89]">{COMPANY_ADDRESS_HISTORY_NOTICE_AR}</span></span>
              </li>
              <li>
                <a href={COMPANY_TEL_HREF} className="inline-flex items-center gap-2.5 hover:text-white transition-colors" dir="ltr">
                  <Phone className="w-4 h-4 text-[#C9A96B] shrink-0" aria-hidden="true" />
                  <span className="font-semibold">اتصال مباشر بمكتب الحجز</span>
                </a>
              </li>
              <li>
                <a href={COMPANY_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 hover:text-white transition-colors">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-[#C9A96B] shrink-0" aria-hidden="true">
                    <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5.016l-1.406 5.141 5.266-1.375c1.484.813 3.141 1.234 4.766 1.234 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.531-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.5.125.688-.094.188-.219.797-.938 1.016-1.25.219-.313.422-.266.719-.156.297.109 1.891.891 2.219 1.047.328.156.547.234.625.359.078.125.078.734-.172 1.438z" />
                  </svg>
                  <span>محادثة واتساب</span>
                </a>
              </li>
            </ul>
          </section>
        </div>

        <nav aria-label="وجهات الليموزين من الإسكندرية" className="mt-8 border-t border-[#C9A96B]/15 pt-5 text-right">
          <h4 className="font-label text-[#D8B879] font-bold">وجهات الليموزين من الإسكندرية</h4>
          <ul className="mt-3 flex flex-wrap gap-2">
            <li>
              <a
                href={`${DESTINATION_HUB_PATH}/`}
                onClick={(event) => {
                  if (!isPlainLeftClick(event)) return;
                  event.preventDefault();
                  onNavigateDestinationsHub?.();
                }}
                className="inline-flex items-center rounded-xl border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] hover:border-[#C9A96B]"
              >
                كل الوجهات
              </a>
            </li>
            {DESTINATION_PAGE_SLUGS.map((slug) => (
              <li key={slug}>
                <a
                  href={`/destinations/${slug}/`}
                  onClick={(event) => {
                    if (!isPlainLeftClick(event)) return;
                    event.preventDefault();
                    onNavigateDestination?.(slug);
                  }}
                  className="inline-flex items-center rounded-xl border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] hover:border-[#C9A96B]"
                >
                  {DESTINATION_PAGES[slug].menuLabelAr}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-9 border-t border-[#C9A96B]/15 pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="font-sub text-xs text-[#8F8E89]">© {new Date().getFullYear()} Al Wakeel Limousine. جميع الحقوق محفوظة.</p>
          <p className="inline-flex items-center gap-2 font-sub text-xs text-[#D8C49B]">
            <Shield className="w-4 h-4 text-[#C9A96B] shrink-0" aria-hidden="true" />
            <span>حجز مباشر دون دفع إلكتروني مسبق</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
