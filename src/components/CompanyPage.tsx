import React, { useEffect, useState } from 'react';
import { pageContent, policyDetails, type CompanyPageSlug, type PolicyDetailSlug } from '../data/companyPageContent';
import { DEFAULT_PUBLIC_SITE_URL, buildHomeSchemaGraph } from '../data/seoCatalog';
export type { CompanyPageSlug } from '../data/companyPageContent';

import { ArrowRight, ShieldCheck, Compass, Building2, FileText, Phone, ChevronLeft, ClipboardCheck, Wallet, CarFront, Luggage, MapPin, Clock3, CreditCard, UserCheck, MessageCircle, RefreshCw, Handshake } from 'lucide-react';
import { COMPANY_TEL_HREF } from '../lib/companyContact';

const policyItems: Array<{ number: string; title: string; summary: string; slug: PolicyDetailSlug; icon: React.ElementType }> = [
  { number: '01', title: 'طلب الحجز وتأكيده', summary: 'متى يتحول طلبك إلى حجز مؤكد؟ وما التفاصيل التي نعتمدها قبل تثبيت الرحلة؟', slug: 'booking-confirmation', icon: ClipboardCheck },
  { number: '02', title: 'السعر وعرض السعر', summary: 'كيف يظهر السعر، ومتى تحتاج الرحلة إلى عرض سعر مخصص؟', slug: 'pricing-quotes', icon: Wallet },
  { number: '03', title: 'فئة الخدمة والسيارة', summary: 'اختيار فئة الانتقال، وكيف نحدد السيارة الملائمة داخلها.', slug: 'service-category', icon: CarFront },
  { number: '04', title: 'الركاب والحقائب', summary: 'أهمية دقة بيانات الركاب والأمتعة في تحديد الفئة المناسبة.', slug: 'passengers-luggage', icon: Luggage },
  { number: '05', title: 'المواعيد ونقاط التحرك', summary: 'تفاصيل الموعد والعنوان والرحلات الجوية وأي تحديث يطرأ عليها.', slug: 'schedule-pickup', icon: MapPin },
  { number: '06', title: 'التعديل والإلغاء', summary: 'الطريقة المعتمدة لطلب التغيير أو إلغاء الحجز وأثر ذلك على الترتيبات.', slug: 'changes-cancellation', icon: RefreshCw },
  { number: '07', title: 'الانتظار والظروف الطارئة', summary: 'ترتيبات الانتظار والتعامل مع التأخير والظروف الخارجة عن السيطرة.', slug: 'waiting-emergencies', icon: Clock3 },
  { number: '08', title: 'الدفع', summary: 'وسائل السداد وتوقيتها، وما الذي لا يطلبه الموقع منك.', slug: 'payment', icon: CreditCard },
  { number: '09', title: 'مسؤوليات العميل', summary: 'المعلومات والتجهيزات التي تساعد على تنفيذ الرحلة وفق الاتفاق.', slug: 'customer-responsibilities', icon: UserCheck },
  { number: '10', title: 'التواصل والشكاوى', summary: 'قنوات التواصل للاستفسارات والتعديلات والملاحظات بعد الخدمة.', slug: 'communication-complaints', icon: MessageCircle },
  { number: '11', title: 'تحديث الشروط', summary: 'النسخة التي تنظم الطلب، وكيف نتعامل مع أي اتفاق خاص مكتوب.', slug: 'terms-updates', icon: FileText },
  { number: '12', title: 'بروتوكول الضيافة وآداب الخدمة', summary: 'معايير التعامل والاستقبال والخصوصية والأمتعة والتواصل المهني أثناء الرحلة.', slug: 'service-etiquette', icon: Handshake },
];

interface CompanyPageProps { slug: CompanyPageSlug; onBack: () => void; }

type PublishedCompanyPageContent = {
  slug: CompanyPageSlug;
  eyebrow: string;
  title: string;
  intro: string;
  seo: string;
  sections: Array<[string, string]>;
};

export const CompanyPage: React.FC<CompanyPageProps> = ({ slug, onBack }) => {
  const isPolicyIndex = slug === 'company-policy';
  const detail = !isPolicyIndex && slug in policyDetails ? policyDetails[slug as PolicyDetailSlug] : null;
  const general = slug in pageContent ? pageContent[slug as keyof typeof pageContent] : null;
  const [cmsContent, setCmsContent] = useState<PublishedCompanyPageContent | null>(null);

  useEffect(() => {
    if (isPolicyIndex) {
      setCmsContent(null);
      return;
    }
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import('../lib/firebaseFirestore').then(({ db, doc, onSnapshot }) => {
      if (!active) return;
      unsubscribe = onSnapshot(
        doc(db, 'publishedSiteContent', slug),
        (snapshot) => {
          if (!active || !snapshot.exists()) {
            setCmsContent(null);
            return;
          }
          const data = snapshot.data();
          if (data.published !== true) {
            setCmsContent(null);
            return;
          }
          const sections = Array.isArray(data.sections)
            ? data.sections.slice(0, 20).map((section: { heading?: unknown; body?: unknown }) => [
                String(section?.heading || ''),
                String(section?.body || ''),
              ] as [string, string])
            : [];
          setCmsContent({
            slug,
            eyebrow: String(data.eyebrow || ''),
            title: String(data.title || ''),
            intro: String(data.intro || ''),
            seo: String(data.seo || ''),
            sections,
          });
        },
        (error) => {
          console.warn('Published page content unavailable; using bundled copy:', error);
          if (active) setCmsContent(null);
        },
      );
    }).catch((error: unknown) => {
      console.warn('Published page content module unavailable; using bundled copy:', error);
      if (active) setCmsContent(null);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [slug, isPolicyIndex]);

  const currentCmsContent = cmsContent?.slug === slug ? cmsContent : null;
  const pageTitle = isPolicyIndex ? 'سياسة الشركة وشروط الخدمة' : currentCmsContent?.title || detail?.title || general?.title || 'سياسة الشركة وشروط الخدمة';
  const intro = isPolicyIndex
    ? 'وضوح التفاصيل هو بداية كل تجربة مميزة. تعرّف على الإطار الذي ينظم طلب الخدمة وتأكيد الرحلة والتعامل مع مختلف تفاصيلها.'
     : currentCmsContent?.intro || detail?.intro || general?.intro || '';
  const description = currentCmsContent?.seo || detail?.seo || intro;
  const sections = currentCmsContent?.sections.length ? currentCmsContent.sections : detail?.sections || general?.sections || [];
  const pageSources = slug === 'el-alamein-airport' ? pageContent['el-alamein-airport'].sources : [];
  // The page's own eyebrow wins: the airport page used to fall through to the
  // privacy label even though its content carries its own line.
  const pageEyebrow = currentCmsContent?.eyebrow || general?.eyebrow || (isPolicyIndex || detail ? 'SERVICE POLICY & CLIENT GUIDELINES' : general && slug === 'about' ? 'AL WAKEEL · OUR STORY' : general && slug === 'vision' ? 'OUR VISION & MISSION' : 'PRIVACY & DATA');
  const Icon = slug === 'about' ? Building2 : slug === 'vision' ? Compass : slug === 'privacy-policy' ? ShieldCheck : slug === 'el-alamein-airport' ? MapPin : FileText;

  useEffect(() => {
    const origin = DEFAULT_PUBLIC_SITE_URL;
    const pageUrl = `${origin}/${slug}/`;
    const previousTitle = document.title;

    const managedMeta = [
      ['name', 'description', description],
      ['property', 'og:type', 'website'],
      ['property', 'og:locale', 'ar_EG'],
      ['property', 'og:site_name', 'Al Wakeel Limousine'],
      ['property', 'og:title', `${pageTitle} | Al Wakeel Limousine`],
      ['property', 'og:description', description],
      ['property', 'og:url', pageUrl],
      ['property', 'og:image', `${origin}/og/al-wakeel-home.jpg`],
      ['property', 'og:image:alt', 'الصورة التعريفية لخدمات الوكيل ليموزين للانتقالات الخاصة بسيارة وسائق من الإسكندرية إلى المطارات والمدن'],
      ['name', 'twitter:card', 'summary_large_image'],
      ['name', 'twitter:title', `${pageTitle} | Al Wakeel Limousine`],
      ['name', 'twitter:description', description],
      ['name', 'twitter:image', `${origin}/og/al-wakeel-home.jpg`],
    ] as const;

    const previousMeta = managedMeta.map(([attribute, key]) => {
      const selector = `meta[${attribute}="${key}"]`;
      const element = document.head.querySelector(selector) as HTMLMetaElement | null;
      return { selector, element, existed: Boolean(element), content: element?.content ?? '' };
    });

    const descriptionTag = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const previousCanonical = canonical?.href || '';
    const canonicalLink = canonical || document.createElement('link');
    canonicalLink.rel = 'canonical';
    canonicalLink.href = pageUrl;
    if (!canonicalLink.parentNode) document.head.appendChild(canonicalLink);

    document.title = `${pageTitle} | Al Wakeel Limousine`;
    managedMeta.forEach(([attribute, key, content]) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = content;
    });

    // Keep one authoritative JSON-LD graph: Organization + WebSite + this page + its breadcrumbs.
    const existingSchema = document.getElementById('al-wakeel-schema-ld') as HTMLScriptElement | null;
    const schemaScript = existingSchema || document.createElement('script');
    const hadExistingSchema = Boolean(existingSchema);
    const previousSchemaText = schemaScript.textContent || '';
    schemaScript.id = 'al-wakeel-schema-ld';
    schemaScript.type = 'application/ld+json';

    const breadcrumbItems = [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${origin}/` },
      ...(slug === 'el-alamein-airport' ? [] : [
        { '@type': 'ListItem', position: 2, name: 'سياسة الشركة وشروط الخدمة', item: `${origin}/company-policy/` },
      ]),
    ];
    if (slug === 'el-alamein-airport') {
      breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: pageTitle, item: pageUrl });
    } else if (!isPolicyIndex && detail) {
      breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: pageTitle, item: pageUrl });
    }
    const pageNode: Record<string, unknown> = {
      '@type': 'WebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: `${pageTitle} | Al Wakeel Limousine`,
      description,
      inLanguage: 'ar-EG',
      isPartOf: { '@id': `${origin}/#website` },
      about: slug === 'el-alamein-airport' ? { '@id': `${pageUrl}#airport` } : { '@id': `${origin}/#organization` },
      breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
    };
    if (isPolicyIndex) {
      pageNode.mainEntity = {
        '@type': 'ItemList',
        name: 'بنود سياسة الشركة وشروط الخدمة',
        numberOfItems: policyItems.length,
        itemListElement: policyItems.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.title,
          url: `${origin}/${item.slug}/`,
        })),
      };
    }
    const pageEntities: Array<Record<string, unknown>> = [];
    if (slug === 'el-alamein-airport') {
      const airportId = `${pageUrl}#airport`;
      pageNode.mainEntity = { '@id': airportId };
      pageEntities.push({
        '@type': 'Airport',
        '@id': airportId,
        name: 'مطار العلمين الدولي',
        alternateName: ['مطار الضبعة', 'El Alamein International Airport'],
        iataCode: 'DBB',
        icaoCode: 'HEAL',
      });
    }
    const homeSchema = buildHomeSchemaGraph(origin);
    const homeGraph = Array.isArray(homeSchema['@graph'])
      ? homeSchema['@graph'] as Array<Record<string, unknown>>
      : [];
    schemaScript.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        ...homeGraph.filter((node) => node['@type'] !== 'WebPage'),
        ...pageEntities,
        pageNode,
        { '@type': 'BreadcrumbList', '@id': `${pageUrl}#breadcrumb`, itemListElement: breadcrumbItems },
      ],
    });
    if (!schemaScript.parentNode) document.head.appendChild(schemaScript);

    return () => {
      if (hadExistingSchema) schemaScript.textContent = previousSchemaText;
      else schemaScript.remove();
      document.title = previousTitle;
      previousMeta.forEach(({ selector, existed, content }) => {
        const current = document.head.querySelector(selector) as HTMLMetaElement | null;
        if (existed && current) current.content = content;
        else current?.remove();
      });
      if (previousCanonical) canonicalLink.href = previousCanonical;
      else canonicalLink.remove();
      if (descriptionTag && !previousMeta.some((item) => item.selector === 'meta[name="description"]' && item.existed)) descriptionTag.remove();
    };
  }, [pageTitle, description, slug, isPolicyIndex, detail]);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[70vh] bg-[#171717] text-[#F6F5F1]">
      <section className="relative overflow-hidden border-b border-[#C9A96B]/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(201,169,107,.18),transparent_45%),linear-gradient(145deg,#222222,#171717_65%)]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 text-right">
          <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-[#C9A96B] hover:text-[#DFC89B] mb-8">
            <ArrowRight className="w-4 h-4" /> العودة للرئيسية
          </button>
          <div className="flex items-center gap-2 text-[#C9A96B] text-xs tracking-widest mb-4" dir="ltr">
            <Icon className="w-4 h-4" /> {pageEyebrow}
          </div>
          <h1 className="font-page-title text-white mb-4">{pageTitle}</h1>
          <p className="font-body text-[#C6C6C0] max-w-3xl leading-8 whitespace-pre-line">{intro}</p>
          {isPolicyIndex && <p className="font-body text-[#C9A96B] text-sm mt-5">12 بندًا توضح إطار التعامل مع رحلتك، من أول طلب وحتى ما بعد التنفيذ.</p>}
        </div>
      </section>

      {isPolicyIndex ? (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 py-9 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {policyItems.map((item) => {
              const ItemIcon = item.icon;
              return (
                <a key={item.slug} href={`/${item.slug}/`} className="group relative flex min-h-[150px] items-start gap-4 rounded-2xl border border-[#C9A96B]/20 bg-gradient-to-br from-[#252525] to-[#1C1C1C] p-5 sm:p-6 text-right transition duration-300 hover:-translate-y-1 hover:border-[#C9A96B]/55 hover:shadow-[0_18px_42px_rgba(0,0,0,.22)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A96B]">
                  <span className="font-latin text-xs tracking-widest text-[#C9A96B] pt-1">{item.number}</span>
                  <span className="flex-1">
                    <span className="flex items-center gap-2 text-white font-card-heading mb-2"><ItemIcon className="w-4 h-4 text-[#C9A96B]" />{item.title}</span>
                    <span className="block font-body text-sm leading-7 text-[#B7B7B7]">{item.summary}</span>
                    <span className="inline-flex items-center gap-1 mt-3 text-xs text-[#C9A96B]">اقرأ التفاصيل <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" /></span>
                  </span>
                </a>
              );
            })}
          </div>
          <p className="font-body text-xs text-[#9A9A96] leading-7 mt-7">هذه الصفحة تعرض الإطار العام للخدمة. وتُراجع التفاصيل الخاصة بكل رحلة وتُعتمد عند تأكيد الحجز.</p>
        </section>
      ) : (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 py-9 sm:py-12">
          <div className="space-y-4">
            {sections.map(([heading, body], index) => (
              <article key={heading} className="rounded-2xl border border-[#C9A96B]/20 bg-[#222222]/65 p-5 sm:p-7 text-right">
                <div className="flex items-start gap-3">
                  <span className="font-latin text-xs text-[#C9A96B] pt-1">{String(index + 1).padStart(2, '0')}</span>
                  <div><h2 className="font-card-heading text-white mb-2">{heading}</h2><p className="font-body text-[#B7B7B7] leading-8 whitespace-pre-line">{body}</p></div>
                </div>
              </article>
            ))}
          </div>
          {pageSources.length > 0 && (
            <section className="mt-8 rounded-2xl border border-[#C9A96B]/20 bg-[#101010] p-5 sm:p-7 text-right" aria-label="مصادر معلومات المطار">
              <h2 className="font-card-heading text-white mb-3">مصادر المعلومات</h2>
              <p className="font-body text-xs leading-6 text-[#9A9A96] mb-3">المعلومات التعريفية عن المطار وموقعه روجعت بالرجوع إلى المصادر التالية، وآخر مراجعة تحريرية بتاريخ 20 ديسمبر 2026.</p>
              <ul className="space-y-2">
                {pageSources.map((source) => (
                  <li key={source.href}>
                    <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-xs leading-6 text-[#DFC89B] underline underline-offset-4 hover:text-white">{source.label}</a>
                    <span className="text-xs text-[#9A9A96]"> — {source.publisher}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {detail && (
            <a href="/company-policy/" className="inline-flex items-center gap-2 mt-7 text-sm text-[#C9A96B] hover:text-[#DFC89B]"><ArrowRight className="w-4 h-4" /> العودة إلى جميع بنود السياسة</a>
          )}
        </section>
      )}

      {slug === 'el-alamein-airport' && (
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-8">
          <a href="/destinations/alexandria-alamein-airport/" className="flex items-center justify-between gap-4 rounded-2xl border border-[#C9A96B]/30 bg-[#222222] p-5 text-right hover:border-[#C9A96B]">
            <span><span className="block font-card-heading text-white">تحتاج إلى سيارة خاصة من الإسكندرية إلى مطار العلمين؟</span><span className="block font-body text-sm text-[#B7B7B7] mt-2">انتقل إلى صفحة الخدمة لمراجعة التوصيل والاستقبال والفئة وطلب عرض السعر.</span></span>
            <ArrowRight className="w-5 h-5 shrink-0 text-[#C9A96B]" aria-hidden="true" />
          </a>
        </section>
      )}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-10">
        <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#101010] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-right"><p className="font-card-heading text-white">الوكيل لخدمات الليموزين</p><p className="font-sub text-[#9A9A96] mt-1">للاستفسارات والتواصل المباشر</p></div>
          <a href={COMPANY_TEL_HREF} className="inline-flex items-center gap-2 rounded-xl bg-[#C9A96B] text-[#171717] font-bold px-5 py-3"><Phone className="w-4 h-4" /> اتصل بمكتب الحجز</a>
        </div>
      </section>
    </main>
  );
};
