import type { ServiceCategoryKey } from '../types.ts';
import { SERVICE_CATEGORIES_CONTENT } from './serviceCategoriesContent';
import type { ServiceCategorySlug } from './serviceCategoryTypes';
export type { ServiceCategorySlug } from './serviceCategoryTypes';
import { COMPANY_WHATSAPP_NUMBER } from '../lib/companyContact';
import { COMPANY_ADDRESS_STREET_AR, COMPANY_CITY_AR, COMPANY_EMAILS, COMPANY_LEGAL_NAME_AR, COMPANY_LINKEDIN_URL, COMPANY_PREVIOUS_ADDRESS_AR, COMPANY_SEO } from '../lib/companyInfo';
import { DAILY_RENTAL_FARES } from '../../shared/pricing-fares.js';
import { SITE_ORIGIN } from '../../config/site-origin.mjs';

export interface ServiceSeoEntry {
  key: ServiceCategoryKey;
  slug: ServiceCategorySlug;
  path: `/services/${ServiceCategorySlug}`;
  nameAr: string;
  nameEn: string;
  seoTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImagePath: string;
  ogImageAltAr: string;
}

export const DEFAULT_PUBLIC_SITE_URL = SITE_ORIGIN;

export function resolveSiteOrigin(explicitOrigin?: string | null): string {
  const candidate = (explicitOrigin || '').trim().replace(/\/+$/, '');
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

export const HOME_SEO = {
  title: 'ليموزين الإسكندرية | سيارات خاصة للمطارات والرحلات – الوكيل',
  // The heading the visitor reads in the hero. The prerendered HTML repeats it as
  // the document's single H1 so the shell and the rendered app describe one topic.
  h1: 'ليموزين الإسكندرية لرحلات خاصة تليق بوجهتك',
  metaDescription:
    'ليموزين الإسكندرية من الوكيل: سيارات خاصة للمطارات والانتقالات بين المدن، إلى برج العرب والقاهرة وسفنكس والعلمين، بسعر واضح قبل تأكيد الرحلة.',
  ogTitle: 'ليموزين الإسكندرية للمطارات والانتقالات الخاصة | Al Wakeel Limousine',
  ogDescription:
    'خدمات ليموزين الإسكندرية بسيارات خاصة للمطارات والانتقالات بين المدن. برج العرب والقاهرة والعلمين والساحل الشمالي، مع فئات تناسب الركاب والحقائب ومراجعة واضحة للسعر قبل التأكيد.',
  ogImagePath: '/og/al-wakeel-home.jpg',
  ogImageAltAr: 'خدمة الليموزين التنفيذي والنقل الخاص من Al Wakeel Limousine',
};

const SERVICE_SEO_METADATA: Record<ServiceCategorySlug, Omit<ServiceSeoEntry, 'key' | 'slug' | 'path' | 'nameAr' | 'nameEn'>> = {
  'sedan-comfort': {
    seoTitle: "سيدان خاصة من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    metaDescription: "احجز سيارة سيدان خاصة من الإسكندرية إلى مطار برج العرب أو القاهرة، أو اطلب استقبالًا من المطار. حتى 3 ركاب و3 حقائب، مع سعر المسار المعتمد قبل تأكيد الرحلة.",
    ogTitle: "سيدان خاصة من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    ogDescription: "توصيل واستقبال مطارات بسيارة سيدان خاصة حتى 3 ركاب و3 حقائب. حدّد الوجهة والاتجاه والحمولة وراجع السعر قبل التأكيد.",
    ogImagePath: '/og/sedan-comfort.jpg',
    ogImageAltAr: 'فئة سيدان مريحة للتنقل الخاص من الوكيل لخدمات الليموزين',
    
  },
  premium: {
    seoTitle: "سيارة بريميوم من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    metaDescription: "سيارة بريميوم خاصة من الإسكندرية لتوصيل أو استقبال المطارات، بمساحة أوسع وفق تركيبة الركاب والحقائب. راجع حدود السعة وسعر المسار أو اطلب عرض سعر.",
    ogTitle: "سيارة بريميوم من الإسكندرية للمطارات والانتقالات الخاصة | الوكيل",
    ogDescription: "فئة بريميوم للمسافر الذي يحتاج مساحة أوسع من السيدان. راجع سعة الركاب والحقائب والسعر المعتمد للمسار قبل إرسال طلبك.",
    ogImagePath: '/og/premium.jpg',
    ogImageAltAr: 'فئة بريميوم للتنقل التنفيذي الخاص من الوكيل لخدمات الليموزين',
    
  },
  'mini-van': {
    seoTitle: "ميني فان خاصة من الإسكندرية للمطارات والعائلات | الوكيل",
    metaDescription: "ميني فان خاصة للعائلات والحقائب الأكبر في رحلات مطار برج العرب والقاهرة وسفنكس والعلمين. راجع سعة الركاب والأمتعة واطلب عرض سعر للمسار قبل التأكيد.",
    ogTitle: "ميني فان خاصة من الإسكندرية للمطارات والرحلات العائلية | الوكيل",
    ogDescription: "مساحة عملية للمجموعة والحقائب في رحلات المطارات والانتقالات الخاصة، مع مراجعة السعة والتوافر وعرض السعر قبل التأكيد.",
    ogImagePath: '/og/mini-van.jpg',
    ogImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    
  },
  'mini-van-premium': {
    seoTitle: "ميني فان فخمة لاستقبال المطارات من الإسكندرية | الوكيل",
    metaDescription: "ميني فان فخمة لاستقبال الضيوف من مطار برج العرب أو القاهرة أو سفنكس، وللانتقالات الخاصة من الإسكندرية. راجع سعة المجموعة والحقائب واطلب عرض سعر.",
    ogTitle: "ميني فان فخمة لاستقبال ضيوف المطارات من الإسكندرية | الوكيل",
    ogDescription: "فئة ضيافة للمجموعات الصغيرة واستقبال الضيوف من المطارات، مع حدود سعة واضحة ومراجعة التوافر والسعر قبل التأكيد.",
    ogImagePath: '/og/mini-van-premium.jpg',
    ogImageAltAr: 'فئة ميني فان فخمة من الوكيل لخدمات الليموزين',
    
  },
  van: {
    seoTitle: "فان خاصة للمجموعات من الإسكندرية إلى المطارات والمدن | الوكيل",
    metaDescription: "فان خاصة للمجموعات حتى 10 ركاب و10 حقائب في رحلات مطار برج العرب والقاهرة والعلمين والانتقالات بين المدن. أرسل المسار والموعد والحمولة لعرض السعر.",
    ogTitle: "فان خاصة للمجموعات ورحلات المطارات من الإسكندرية | الوكيل",
    ogDescription: "فئة فان للمجموعات حتى 10 ركاب و10 حقائب، مع مراجعة المسار والتوقفات والسعة وعرض السعر قبل اعتماد الرحلة.",
    ogImagePath: '/og/al-wakeel-home.jpg',
    ogImageAltAr: 'فئة فان للمجموعات من الوكيل لخدمات الليموزين',
    
  },
};
const SERVICE_CATEGORY_SLUGS = Object.keys(SERVICE_CATEGORIES_CONTENT) as ServiceCategorySlug[];

export const SERVICE_SEO_CATALOG: Record<ServiceCategorySlug, ServiceSeoEntry> = Object.fromEntries(
  SERVICE_CATEGORY_SLUGS.map((slug) => {
    const category = SERVICE_CATEGORIES_CONTENT[slug];
    return [slug, {
      ...SERVICE_SEO_METADATA[slug],
      key: category.categoryKey,
      slug,
      path: `/services/${slug}`,
      nameAr: category.titleAr,
      nameEn: category.titleEn,
    }];
  })
) as Record<ServiceCategorySlug, ServiceSeoEntry>;

export const CATEGORY_KEY_TO_SLUG: Record<ServiceCategoryKey, ServiceCategorySlug> = Object.fromEntries(
  SERVICE_CATEGORY_SLUGS.map((slug) => [SERVICE_CATEGORIES_CONTENT[slug].categoryKey, slug])
) as Record<ServiceCategoryKey, ServiceCategorySlug>;

export const ALL_SERVICE_SLUGS: ServiceCategorySlug[] = SERVICE_CATEGORY_SLUGS;


export const CATEGORY_KEY_TO_SLUG: Record<ServiceCategoryKey, ServiceCategorySlug> = {
  sedan_comfort: 'sedan-comfort',
  suv_premium: 'premium',
  mini_van: 'mini-van',
  mini_van_premium: 'mini-van-premium',
  van: 'van',
};

export const ALL_SERVICE_SLUGS: ServiceCategorySlug[] = [
  'sedan-comfort',
  'premium',
  'mini-van',
  'mini-van-premium',
  'van',
];

export function isServiceCategorySlug(value: string | null | undefined): value is ServiceCategorySlug {
  if (!value) return false;
  return Object.prototype.hasOwnProperty.call(SERVICE_SEO_CATALOG, value);
}

export function getServiceSeoByCategoryKey(key: ServiceCategoryKey): ServiceSeoEntry {
  return SERVICE_SEO_CATALOG[CATEGORY_KEY_TO_SLUG[key]];
}

export function getServiceCategoryPath(slugOrKey: ServiceCategorySlug | ServiceCategoryKey): string {
  const slug = isServiceCategorySlug(slugOrKey)
    ? slugOrKey
    : CATEGORY_KEY_TO_SLUG[slugOrKey];
  return SERVICE_SEO_CATALOG[slug].path;
}

export function parseServiceSlugFromLocation(
  pathname: string,
  search: string = '',
  hash: string = ''
): ServiceCategorySlug | null {
  const cleanPath = pathname.replace(/\/+$/, '');
  const match = cleanPath.match(/^\/services\/([a-z0-9-]+)$/i);
  if (match && isServiceCategorySlug(match[1].toLowerCase())) {
    return match[1].toLowerCase() as ServiceCategorySlug;
  }

  if (hash) {
    const hashMatch = hash.replace(/^#/, '').replace(/\/+$/, '').match(/^\/services\/([a-z0-9-]+)$/i);
    if (hashMatch && isServiceCategorySlug(hashMatch[1].toLowerCase())) {
      return hashMatch[1].toLowerCase() as ServiceCategorySlug;
    }
  }

  if (search) {
    const params = new URLSearchParams(search);
    const paramCat = (params.get('category') || params.get('service') || '').trim().toLowerCase();
    if (isServiceCategorySlug(paramCat)) {
      return paramCat;
    }
  }

  return null;
}

/**
 * One organization node for every page.
 *
 * Google reads the company as an Organization and as a LocalBusiness; typing the
 * node as both, with one @id, keeps every page pointing at the same entity
 * instead of three near-duplicate copies. sameAs is deliberately absent: the
 * company has no verified official profile yet, and a guessed link would be worse
 * than no link.
 */
export const ORGANIZATION_TYPES = ['Organization', 'LocalBusiness'] as const;

export function buildOrganizationNode(
  siteOriginInput?: string | null,
  options: { withOfferCatalog?: boolean } = {}
): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const businessId = `${origin}/#organization`;
  const node: Record<string, unknown> = {
    '@type': [...ORGANIZATION_TYPES],
    '@id': businessId,
    name: COMPANY_SEO.fullName,
    legalName: COMPANY_LEGAL_NAME_AR,
    alternateName: COMPANY_SEO.nameEn,
    sameAs: [COMPANY_LINKEDIN_URL],
    url: `${origin}/`,
    image: `${origin}${HOME_SEO.ogImagePath}`,
    logo: `${origin}/brand-mark.svg`,
    description:
      'خدمات ليموزين وتنقل خاص تنفيذي من الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين الدولي DBB والساحل الشمالي.',
    telephone: COMPANY_WHATSAPP_NUMBER,
    email: COMPANY_EMAILS.general,
    address: {
      '@type': 'PostalAddress',
      streetAddress: COMPANY_ADDRESS_STREET_AR,
      addressLocality: COMPANY_CITY_AR,
      addressCountry: 'EG',
      postalCode: '21529',
    },
    additionalProperty: {
      '@type': 'PropertyValue',
      name: 'Previous business address (historical; not current)',
      value: COMPANY_PREVIOUS_ADDRESS_AR,
    },
    areaServed: [
      { '@type': 'City', name: 'الإسكندرية' },
      { '@type': 'Airport', name: 'مطار الإسكندرية الدولي', alternateName: 'مطار برج العرب الدولي' },
      { '@type': 'Airport', name: 'مطار القاهرة الدولي' },
      { '@type': 'Airport', name: 'مطار سفنكس الدولي' },
      { '@type': 'Airport', name: 'مطار العلمين الدولي', iataCode: 'DBB', icaoCode: 'HEAL' },
      { '@type': 'Place', name: 'الساحل الشمالي' },
    ],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'general inquiries',
        email: COMPANY_EMAILS.general,
        telephone: COMPANY_WHATSAPP_NUMBER,
        areaServed: 'EG',
        availableLanguage: ['ar', 'en'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'booking',
        email: COMPANY_EMAILS.booking,
        areaServed: 'EG',
        availableLanguage: ['ar', 'en'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: COMPANY_EMAILS.customerCare,
        areaServed: 'EG',
        availableLanguage: ['ar', 'en'],
      },
      {
        '@type': 'ContactPoint',
        contactType: 'reservations',
        email: COMPANY_EMAILS.reservations,
        areaServed: 'EG',
        availableLanguage: ['ar', 'en'],
      },
    ],
  };
  if (options.withOfferCatalog) {
    node.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: 'فئات خدمة الليموزين والنقل الخاص',
      itemListElement: ALL_SERVICE_SLUGS.map((slug) => {
        const entry = SERVICE_SEO_CATALOG[slug];
        return {
          '@type': 'Service',
          name: `فئة ${entry.nameAr}`,
          alternateName: entry.nameEn,
          serviceType: 'Private Limousine & Chauffeur Transfer',
          description: entry.metaDescription,
          url: `${origin}${entry.path}/`,
          provider: { '@id': businessId },
        };
      }),
    };
  }
  return node;
}

/**
 * Daily rental is sold from the home page, not from its own route, so it has no
 * page to describe it. This Service node carries the published packages and the
 * exact figures from shared/pricing-fares.js: no price is written here.
 */
export function buildDailyRentalServiceNode(siteOriginInput?: string | null): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const packages = Object.values(DAILY_RENTAL_FARES);
  return {
    '@type': 'Service',
    '@id': `${origin}/#daily-rental`,
    name: 'تأجير يومي بسيارة وسائق داخل الإسكندرية',
    serviceType: 'Private chauffeur daily rental',
    description:
      'سيارة واحدة بسائق داخل الإسكندرية لمدة محددة ومسافة محددة لكل باقة، بسعر الباقة المعلن قبل إرسال الطلب.',
    provider: { '@id': `${origin}/#organization` },
    areaServed: { '@type': 'City', name: 'الإسكندرية' },
    offers: packages.map((pkg) => ({
      '@type': 'Offer',
      name: pkg.titleAr,
      price: pkg.price,
      priceCurrency: 'EGP',
      url: `${origin}/`,
      description: `حتى ${pkg.maxHours} ساعات ومسافة حتى ${pkg.maxKm} كم داخل الإسكندرية.`,
    })),
  };
}

export function buildHomeSchemaGraph(siteOriginInput?: string | null): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const businessId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        ...buildOrganizationNode(origin, { withOfferCatalog: true }),
        makesOffer: { '@id': `${origin}/#daily-rental` },
      },
      buildDailyRentalServiceNode(origin),
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: COMPANY_SEO.nameEn,
        inLanguage: 'ar-EG',
        publisher: { '@id': businessId },
      },
      {
        '@type': 'WebPage',
        '@id': `${origin}/#webpage`,
        url: `${origin}/`,
        name: HOME_SEO.title,
        description: HOME_SEO.metaDescription,
        inLanguage: 'ar-EG',
        isPartOf: { '@id': websiteId },
        about: { '@id': businessId },
      },
    ],
  };
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/**
 * The page's visible questions, published as FAQPage structured data.
 *
 * The caller passes the exact strings the page renders, so the markup and the
 * page cannot drift apart. No question is written here.
 */
export function buildFaqPageNode(pageUrl: string, items: FaqEntry[]): Record<string, unknown> | null {
  const cleaned = items
    .map((item) => ({ question: String(item.question || '').trim(), answer: String(item.answer || '').trim() }))
    .filter((item) => item.question && item.answer);
  if (!cleaned.length) return null;
  return {
    '@type': 'FAQPage',
    '@id': `${pageUrl}#faq`,
    inLanguage: 'ar-EG',
    isPartOf: { '@id': `${pageUrl}#webpage` },
    mainEntity: cleaned.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function buildServiceCategorySchemaGraph(
  slug: ServiceCategorySlug,
  siteOriginInput?: string | null,
  faqs: FaqEntry[] = []
): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const entry = SERVICE_SEO_CATALOG[slug];
  const pageUrl = `${origin}${entry.path}/`;
  const businessId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;

  const serviceNode: Record<string, unknown> = {
    '@type': 'Service',
    '@id': `${pageUrl}#service`,
    name: `خدمة ليموزين فئة ${entry.nameAr}`,
    alternateName: entry.nameEn,
    serviceType: 'Private Limousine & Chauffeur Transfer',
    category: entry.nameEn,
    description: entry.metaDescription,
    url: pageUrl,
    image: `${origin}${entry.ogImagePath}`,
    provider: { '@id': businessId },
    areaServed: ['الإسكندرية', 'مطار برج العرب (مطار الإسكندرية الدولي)', 'مطار القاهرة الدولي', 'مطار سفنكس الدولي', 'مطار العلمين الدولي (DBB)', 'الساحل الشمالي'],
  };

  const faqNode = buildFaqPageNode(pageUrl, faqs);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin),
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: COMPANY_SEO.nameEn,
        inLanguage: 'ar-EG',
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: entry.seoTitle,
        description: entry.metaDescription,
        inLanguage: 'ar-EG',
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': `${pageUrl}#service` },
        breadcrumb: { '@id': `${pageUrl}#breadcrumb` },
        ...(faqNode ? { hasPart: { '@id': `${pageUrl}#faq` } } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'الرئيسية',
            item: `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `فئة ${entry.nameAr}`,
            item: pageUrl,
          },
        ],
      },
      serviceNode,
      ...(faqNode ? [faqNode] : []),
    ],
  };
}
