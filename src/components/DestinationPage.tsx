import React, { useEffect } from 'react';
import { ArrowLeft, ArrowLeftRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  DESTINATION_HUB_PATH,
  DESTINATIONS_HUB,
  DESTINATION_PAGES,
  DESTINATION_PAGE_SLUGS,
  QUOTE_LINE_AR,
  approvedFareForRoute,
  type DestinationPageSlug,
} from '../data/destinationPages';
import type { ServiceCategoryKey } from '../types';
import { buildDestinationSchemaGraph } from '../data/destinationSchema';
import { DEFAULT_PUBLIC_SITE_URL } from '../data/seoCatalog';
import { formatEgp } from '../lib/currency';

const PRICED_CATEGORIES: Array<{ key: ServiceCategoryKey; labelAr: string; routeId: string }> = [
  { key: 'sedan_comfort', labelAr: 'سيدان مريحة', routeId: 'sedanPrice' },
  { key: 'suv_premium', labelAr: 'بريميوم', routeId: 'suvPrice' },
];

export const DestinationPage: React.FC<{
  slug: DestinationPageSlug;
  onNavigateHome: () => void;
  onBook: (origin: string, destination: string) => void;
}> = ({ slug, onNavigateHome, onBook }) => {
  const entry = DESTINATION_PAGES[slug];
  const origin = DEFAULT_PUBLIC_SITE_URL;
  const pageUrl = `${origin}/destinations/${slug}/`;
  const approved = approvedFareForRoute(entry.routeId);
  const lastReviewedOn = entry.sources.reduce((latest, source) => source.checkedOn > latest ? source.checkedOn : latest, '');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = entry.title;
    const setMeta = (selector: string, attribute: string, value: string) => {
      let tag = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute === 'property' ? 'property' : 'name', selector.split('"')[1]);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', value);
    };
    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    const previousCanonical = canonical.href;
    canonical.href = pageUrl;
    setMeta('meta[name="description"]', 'name', entry.description);
    setMeta('meta[property="og:title"]', 'property', entry.ogTitle);
    setMeta('meta[property="og:description"]', 'property', entry.ogDescription);
    setMeta('meta[property="og:url"]', 'property', pageUrl);
    const ogImage = new URL(entry.ogImagePath, pageUrl).toString();
    setMeta('meta[property="og:image"]', 'property', ogImage);
    setMeta('meta[property="og:image:width"]', 'property', '1200');
    setMeta('meta[property="og:image:height"]', 'property', '630');
    setMeta('meta[property="og:image:alt"]', 'property', entry.ogImageAltAr);
    setMeta('meta[name="twitter:image"]', 'name', ogImage);
    setMeta('meta[name="twitter:card"]', 'name', 'summary_large_image');

    const schemaId = 'al-wakeel-schema-ld';
    const previousSchema = document.getElementById(schemaId) as HTMLScriptElement | null;
    const schemaScript = previousSchema || document.createElement('script');
    const previousSchemaText = schemaScript.textContent || '';
    schemaScript.id = schemaId;
    schemaScript.type = 'application/ld+json';
    schemaScript.textContent = JSON.stringify(buildDestinationSchemaGraph(slug, origin), null, 2);
    if (!schemaScript.parentNode) document.head.appendChild(schemaScript);

    return () => {
      document.title = previousTitle;
      if (previousCanonical) canonical!.href = previousCanonical;
      if (previousSchema) schemaScript.textContent = previousSchemaText;
      else schemaScript.remove();
    };
  }, [entry, pageUrl]);

  return (
    <main id="main-content" tabIndex={-1} className="bg-[#101010] text-[#F6F5F1] min-h-screen pb-14">
      <div className="bg-[#171717]/85 border-b border-[#C9A96B]/15">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-3 flex items-center gap-2 text-xs text-[#9A9A96]">
          <button type="button" onClick={onNavigateHome} className="hover:text-[#DFC89B]">الرئيسية</button>
          <span aria-hidden="true">/</span>
          <a href="/destinations/" className="text-[#DFC89B] hover:text-[#F6F5F1]">الوجهات</a>
          <span aria-hidden="true">/</span>
          <span className="text-[#F6F5F1]">{entry.h1}</span>
        </div>
      </div>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-8 sm:pt-12 text-right">
        <p className="font-label text-[#C9A96B] text-xs tracking-[0.18em]">AL WAKEEL LIMOUSINE</p>
        <h1 className="font-card-heading text-2xl sm:text-3xl leading-snug mt-2">{entry.h1}</h1>
        <p className="font-body text-[#B7B7B7] leading-8 mt-4">{entry.intro}</p>
      </section>

      {slug === 'alexandria-borg-el-arab-airport' && (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-6" aria-label="صور وإرشادات الانتقال من وإلى المطار">
          <figure className="mb-4 overflow-hidden rounded-2xl border border-[#C9A96B]/25 bg-[#171717]">
            <img
              src="/src/assets/images/hero_soueast_s07_sm.webp"
              alt="تصور بصري لسيارة SUV سوداء أمام مبنى مطار وقت الغروب، للاسترشاد بفئة السيارة وليس صورة توثيقية لسيارة الوكيل"
              width="800"
              height="450"
              loading="eager"
              decoding="async"
              className="block h-auto w-full"
            />
            <figcaption className="px-4 py-3 text-xs leading-6 text-[#9A9A96]">تصور بصري لفئة SUV؛ لا يُقدَّم على أنه صورة حقيقية لسيارة من أسطول الوكيل.</figcaption>
          </figure>
          <figure className="overflow-hidden rounded-2xl border border-[#C9A96B]/25 bg-[#171717]">
            <img
              src="/illustrations/borg-airport-pickup-process.svg"
              alt="ثلاث خطوات لتنسيق استقبال مطار برج العرب: إرسال بيانات الرحلة والركاب والحقائب، مراجعة الطلب وتخصيص السيارة والسائق، ثم تأكيد نقطة اللقاء والتواصل قبل الوصول"
              width="1200"
              height="520"
              loading="eager"
              decoding="async"
              className="block h-auto w-full"
            />
            <figcaption className="px-4 py-3 text-xs leading-6 text-[#9A9A96]">رسم توضيحي لآلية التنسيق، وليس صورة فوتوغرافية للمطار أو لسيارات الأسطول.</figcaption>
          </figure>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="صور أرشيفية رسمية لمبنى الركاب الجديد">
            <figure className="overflow-hidden rounded-xl border border-[#C9A96B]/20 bg-[#171717]">
              <img src="https://civilaviation.gov.eg/News/e9c09efd-44c2-4587-9bb5-c4971b56dccb/20241110_103425210_1397.jpg" alt="صورة أرشيفية من وزارة الطيران المدني لصالة مبنى الركاب الجديد بمطار برج العرب خلال جولة نوفمبر 2024" width="1000" height="667" loading="lazy" decoding="async" className="block w-full h-auto" />
              <figcaption className="px-3 py-2 text-xs leading-5 text-[#9A9A96]">صالة مبنى الركاب الجديد — صورة أرشيفية رسمية، نوفمبر 2024.</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-xl border border-[#C9A96B]/20 bg-[#171717]">
              <img src="https://civilaviation.gov.eg/News/e9c09efd-44c2-4587-9bb5-c4971b56dccb/20241110_103425225_1397.jpg" alt="صورة أرشيفية رسمية لمدخل وصالة مبنى الركاب الجديد بمطار برج العرب في نوفمبر 2024" width="1000" height="667" loading="lazy" decoding="async" className="block w-full h-auto" />
              <figcaption className="px-3 py-2 text-xs leading-5 text-[#9A9A96]">منطقة داخلية بالمبنى — صورة أرشيفية رسمية، نوفمبر 2024.</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-xl border border-[#C9A96B]/20 bg-[#171717]">
              <img src="https://civilaviation.gov.eg/News/e9c09efd-44c2-4587-9bb5-c4971b56dccb/20241110_103425241_1397.jpg" alt="صورة أرشيفية رسمية للمساحة الداخلية بمبنى الركاب الجديد في مطار برج العرب" width="1000" height="667" loading="lazy" decoding="async" className="block w-full h-auto" />
              <figcaption className="px-3 py-2 text-xs leading-5 text-[#9A9A96]">مشهد من المبنى الجديد — صورة أرشيفية رسمية، نوفمبر 2024.</figcaption>
            </figure>
          </div>
          <nav aria-label="محتويات دليل مطار برج العرب" className="mt-5 rounded-2xl border border-[#C9A96B]/20 bg-[#171717] p-5">
            <h2 className="font-card-heading text-white text-base mb-3">انتقل مباشرة إلى ما تحتاجه</h2>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 list-decimal list-inside text-sm text-[#DFC89B]">
              {entry.sections.map((section, index) => (
                <li key={section.heading}><a className="underline underline-offset-4 hover:text-white" href={`#destination-section-${index + 1}`}>{section.heading}</a></li>
              ))}
              <li><a className="underline underline-offset-4 hover:text-white" href="#destination-faq">الأسئلة الشائعة</a></li>
            </ol>
          </nav>
        </section>
      )}

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8" aria-label="الفئات والأسعار">
        <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#171717] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[#C9A96B] font-label">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>الفئات على هذا المسار</span>
          </div>
          <ul className="mt-4 divide-y divide-[#C9A96B]/15">
            {PRICED_CATEGORIES.map((category) => {
              const price = approved ? approved[category.routeId as 'sedanPrice' | 'suvPrice'] : null;
              return (
                <li key={category.key} className="flex items-center justify-between gap-3 py-3">
                  <span className="text-sm text-[#F6F5F1]">{category.labelAr}</span>
                  <span className="font-bold text-[#C9A96B] tabular-nums text-sm">
                    {price !== null && price !== undefined ? `${formatEgp(price)}` : QUOTE_LINE_AR}
                  </span>
                </li>
              );
            })}
            <li className="flex items-center justify-between gap-3 py-3">
              <span className="text-sm text-[#F6F5F1]">ميني فان · ميني فان فخمة · فان</span>
              <span className="font-bold text-[#C9A96B] text-sm">{QUOTE_LINE_AR}</span>
            </li>
          </ul>
          <p className="mt-4 text-xs leading-6 text-[#9A9A96]">
            الأسعار المعروضة هي الأسعار المعتمدة لهذا المسار فقط. أي فئة أو مسار آخر يُعرض كعرض سعر بعد مراجعة تفاصيل الرحلة.
          </p>
          {slug === 'alexandria-borg-el-arab-airport' && (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onBook(entry.bookingOrigin, entry.bookingDestination)}
                className="w-full min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold py-3 px-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                <span>احجز إلى مطار برج العرب</span>
              </button>
              <button
                type="button"
                onClick={() => onBook(entry.bookingDestination, entry.bookingOrigin)}
                className="w-full min-h-[48px] border border-[#C9A96B]/60 hover:bg-[#C9A96B]/10 text-[#DFC89B] font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                <span>اطلب استقبالًا من المطار</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8 space-y-4" aria-label="تفاصيل الخدمة">
        {entry.sections.map((section, index) => (
          <article id={slug === 'alexandria-borg-el-arab-airport' ? `destination-section-${index + 1}` : undefined} key={section.heading} className="rounded-2xl border border-[#C9A96B]/20 bg-[#171717] p-5 scroll-mt-24">
            <h2 className="font-card-heading text-white text-base">{section.heading}</h2>
            <p className="font-body text-[#B7B7B7] leading-8 mt-2">{section.body}</p>
          </article>
        ))}
      </section>

      <section id={slug === 'alexandria-borg-el-arab-airport' ? 'destination-faq' : undefined} className="max-w-5xl mx-auto px-5 sm:px-8 mt-8 scroll-mt-24" aria-label="أسئلة شائعة">
        <h2 className="font-card-heading text-white text-lg mb-3">أسئلة شائعة</h2>
        <div className="space-y-3">
          {entry.faqs.map((faq) => (
            <article key={faq.question} className="rounded-2xl border border-[#C9A96B]/20 bg-[#171717] p-5">
              <h3 className="font-subheading text-[#DFC89B] text-sm">{faq.question}</h3>
              <p className="font-body text-[#B7B7B7] leading-8 mt-2 text-sm">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8" aria-label="مصادر معلومات الوجهة">
        <div className="rounded-2xl border border-[#C9A96B]/15 bg-[#171717] p-5">
          <h2 className="font-card-heading text-white text-base mb-3">مصادر المعلومات</h2>
          <p className="font-body text-xs leading-6 text-[#9A9A96] mb-3">
            المعلومات الجغرافية والتعريفية في هذه الصفحة روجعت بالرجوع إلى المصادر التالية، وآخر مراجعة تحريرية بتاريخ {lastReviewedOn}.
          </p>
          <ul className="space-y-2">
            {entry.sources.map((source) => (
              <li key={source.href}>
                <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-xs leading-6 text-[#DFC89B] underline underline-offset-4 hover:text-white">
                  {source.label}
                </a>
                <span className="text-xs text-[#9A9A96]"> — {source.publisher}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {slug !== 'alexandria-borg-el-arab-airport' && (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8">
          <button
            type="button"
            onClick={() => onBook(entry.bookingOrigin, entry.bookingDestination)}
            className="w-full min-h-[48px] bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold py-3 px-5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            <span>احجز هذه الرحلة</span>
          </button>
        </section>
      )}

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8" aria-label="صفحات ذات صلة">
        <h2 className="font-card-heading text-white text-base mb-3">صفحات ذات صلة</h2>
        <ul className="flex flex-wrap gap-2">
          <li>
            <a href="/about/" className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] hover:border-[#C9A96B]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              عن الوكيل
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </li>
          {entry.related.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] hover:border-[#C9A96B]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {link.label}
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};

export const DestinationsHubPage: React.FC<{
  onNavigateHome: () => void;
}> = ({ onNavigateHome }) => {
  const origin = DEFAULT_PUBLIC_SITE_URL;
  const pageUrl = `${origin}${DESTINATION_HUB_PATH}/`;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = DESTINATIONS_HUB.title;
    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    const previousCanonical = canonical.href;
    canonical.href = pageUrl;
    let description = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.appendChild(description);
    }
    const previousDescription = description.content;
    description.content = DESTINATIONS_HUB.description;
    return () => {
      document.title = previousTitle;
      if (previousCanonical) canonical!.href = previousCanonical;
      description!.content = previousDescription;
    };
  }, [pageUrl]);

  return (
    // No min-h-screen here: the hub is a short page, and a forced full-height
    // main left a black void under the last card on a desktop screen.
    <main id="main-content" tabIndex={-1} className="bg-[#101010] text-[#F6F5F1] pb-14">
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-8 sm:pt-12 text-right">
        <p className="font-label text-[#C9A96B] text-xs tracking-[0.18em]">AL WAKEEL LIMOUSINE</p>
        <h1 className="font-card-heading text-2xl sm:text-3xl leading-snug mt-2">{DESTINATIONS_HUB.h1}</h1>
        <p className="font-body text-[#B7B7B7] leading-8 mt-4">{DESTINATIONS_HUB.intro}</p>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8" aria-label="صفحات الوجهات">
        <h2 className="font-card-heading text-white text-lg mb-3">الوجهات</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DESTINATION_PAGE_SLUGS.map((slug) => {
            const entry = DESTINATION_PAGES[slug];
            return (
              <li key={slug}>
                <a
                  href={`/destinations/${slug}/`}
                  className="group block overflow-hidden rounded-2xl border border-[#C9A96B]/25 bg-[#171717] hover:border-[#C9A96B] transition-colors"
                >
                  {/* The page's own link-preview artwork: a destination is a place,
                      and the list read as a wall of text without a picture. */}
                  <img
                    src={entry.ogImagePath}
                    alt={entry.ogImageAltAr}
                    width={1200}
                    height={630}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto bg-[#101010]"
                  />
                  <span className="block p-4">
                    <span className="font-subheading text-[#F6F5F1] text-sm">{entry.h1}</span>
                    <span className="mt-1 block text-xs leading-6 text-[#9A9A96]">{entry.description}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="max-w-5xl mx-auto px-5 sm:px-8 mt-8" aria-label="فئات الخدمة">
        <h2 className="font-card-heading text-white text-lg mb-3">فئات الخدمة</h2>
        <ul className="flex flex-wrap gap-2">
          {[
            { href: '/services/sedan-comfort/', label: 'سيدان مريحة' },
            { href: '/services/premium/', label: 'بريميوم' },
            { href: '/services/mini-van/', label: 'ميني فان' },
            { href: '/services/mini-van-premium/', label: 'ميني فان فخمة' },
            { href: '/services/van/', label: 'فان' },
          ].map((link) => (
            <li key={link.href}>
              <a href={link.href} className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B] hover:border-[#C9A96B]">{link.label}</a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onNavigateHome} className="mt-6 text-xs text-[#9A9A96] hover:text-[#DFC89B]">العودة إلى الرئيسية</button>
      </section>
    </main>
  );
};
