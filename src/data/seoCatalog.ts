import { ServiceCategoryKey } from '../types.ts';

export type ServiceCategorySlug =
  | 'sedan-comfort'
  | 'premium'
  | 'mini-van'
  | 'mini-van-premium'
  | 'van'
  | 'luxury';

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
  ogImagePath: `/og/${ServiceCategorySlug}.jpg`;
  ogImageAltAr: string;
}

export const DEFAULT_PUBLIC_SITE_URL = 'https://al-wakeel-limousine.pages.dev';

export function resolveSiteOrigin(explicitOrigin?: string | null): string {
  const candidate = (explicitOrigin || '').trim().replace(/\/+$/, '');
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return candidate;
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

export const HOME_SEO = {
  title: 'ليموزين الإسكندرية للمطارات والرحلات الخاصة | Al Wakeel Limousine',
  metaDescription:
    'خدمات ليموزين خاصة من الإسكندرية إلى مطار برج العرب ومطار القاهرة ومطار سفنكس، ورحلات إلى الساحل الشمالي والوجهات المتاحة. اختر فئة الخدمة وفق عدد الركاب والحقائب، وراجع السعر المعتمد أو اطلب عرض سعر قبل إرسال الطلب.',
  ogTitle: 'ليموزين خاص من الإسكندرية إلى المطارات والوجهات | Al Wakeel Limousine',
  ogDescription:
    'من الإسكندرية إلى المطارات والوجهات الرئيسية، اختر فئة الليموزين الملائمة لعدد الركاب والحقائب. راجع السعر المعتمد أو اطلب عرض سعر للمسارات غير المدرجة قبل إرسال الحجز.',
  ogImagePath: '/og/al-wakeel-home.jpg',
  ogImageAltAr: 'خدمة الليموزين التنفيذي والنقل الخاص من Al Wakeel Limousine',
};

export const SERVICE_SEO_CATALOG: Record<ServiceCategorySlug, ServiceSeoEntry> = {
  'sedan-comfort': {
    key: 'sedan_comfort',
    slug: 'sedan-comfort',
    path: '/services/sedan-comfort',
    nameAr: 'سيدان مريحة',
    nameEn: 'Comfort Sedan',
    seoTitle: 'ليموزين سيدان من الإسكندرية إلى المطارات | الوكيل',
    metaDescription:
      'ليموزين سيدان خاص من الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو مطار سفنكس، حتى 3 أفراد و3 حقائب. راجع سعر المسار المعتمد قبل إرسال الحجز.',
    ogTitle: 'ليموزين سيدان حتى 3 أفراد و3 حقائب | Al Wakeel Limousine',
    ogDescription:
      'رحلة سيدان خاصة من الإسكندرية إلى المطارات، حتى 3 أفراد و3 حقائب، مع سعر واضح للمسارات المعتمدة قبل إرسال الطلب.',
    ogImagePath: '/og/sedan-comfort.jpg',
    ogImageAltAr: 'فئة سيدان مريحة للتنقل الخاص من الوكيل لخدمات الليموزين',
  },
  premium: {
    key: 'suv_premium',
    slug: 'premium',
    path: '/services/premium',
    nameAr: 'بريميوم',
    nameEn: 'Premium',
    seoTitle: 'ليموزين بريميوم من الإسكندرية للمطارات | الوكيل',
    metaDescription:
      'فئة بريميوم لانتقالات الليموزين الخاصة من الإسكندرية إلى المطارات والوجهات المتاحة. تُراجع السعة وفق عدد الركاب والحقائب معًا، ويظهر السعر المعتمد للمسارات المسعّرة قبل إرسال الطلب.',
    ogTitle: 'فئة بريميوم بمساحة أوسع للركاب والحقائب | Al Wakeel Limousine',
    ogDescription:
      'اختر فئة بريميوم لرحلتك الخاصة من الإسكندرية إلى المطارات أو بين المدن، وفق حدود السعة المعتمدة وسعر المسار الظاهر بالتطبيق.',
    ogImagePath: '/og/premium.jpg',
    ogImageAltAr: 'فئة بريميوم للتنقل التنفيذي الخاص من الوكيل لخدمات الليموزين',
  },
  'mini-van': {
    key: 'mini_van',
    slug: 'mini-van',
    path: '/services/mini-van',
    nameAr: 'ميني فان',
    nameEn: 'Mini Van',
    seoTitle: 'ليموزين ميني فان للعائلات والمجموعات من الإسكندرية | الوكيل',
    metaDescription:
      'ليموزين ميني فان للعائلات والمجموعات من الإسكندرية إلى المطارات والوجهات المتاحة. يحدد النظام التقييم وفق عدد الركاب والحقائب معًا مع مراجعة السعة قبل التأكيد.',
    ogTitle: 'ميني فان للعائلات والمجموعات | Al Wakeel Limousine',
    ogDescription:
      'اجمع مجموعتك في رحلة واحدة عندما تسمح السعة. يوازن نظام الحجز بين عدد الركاب والحقائب ويعرض السعر بعد مراجعة تفاصيل المسار.',
    ogImagePath: '/og/mini-van.jpg',
    ogImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
  },
  'mini-van-premium': {
    key: 'mini_van_premium',
    slug: 'mini-van-premium',
    path: '/services/mini-van-premium',
    nameAr: 'ميني فان بريميوم',
    nameEn: 'Premium Mini Van',
    seoTitle: 'ليموزين ميني فان بريميوم للرحلات الخاصة | الوكيل',
    metaDescription:
      'ميني فان بريميوم فئة مستقلة للرحلات الخاصة واستقبال الضيوف. تُراجع ملاءمة السعة وفق عدد الركاب والحقائب، ويُحدد السعر وفق تفاصيل المسار.',
    ogTitle: 'ميني فان بريميوم لضيافة خاصة | Al Wakeel Limousine',
    ogDescription:
      'فئة مستقلة للرحلات الخاصة بميني فان بريميوم، مع مراجعة ملاءمة السعة والسعر وفق تفاصيل الرحلة.',
    ogImagePath: '/og/mini-van-premium.jpg',
    ogImageAltAr: 'فئة ميني فان بريميوم الفاخرة من الوكيل لخدمات الليموزين',
  },
  van: {
    key: 'van', slug: 'van', path: '/services/van', nameAr: 'فان', nameEn: 'Van',
    seoTitle: 'ليموزين فان تويوتا هاي إيس من الإسكندرية | الوكيل',
    metaDescription: 'خدمة فان خاصة من الإسكندرية للمجموعات الكبيرة باستخدام فئة Toyota Hiace M55 2026، حتى 10 أفراد و10 حقائب كحد أقصى. السعر بعد مراجعة تفاصيل الرحلة.',
    ogTitle: 'فان للمجموعات حتى 10 أفراد و10 حقائب | Al Wakeel Limousine',
    ogDescription: 'فئة فان للمجموعات الكبيرة والانتقالات الخاصة، مع مراجعة السعر وفق الوجهة وتفاصيل الرحلة.',
    ogImagePath: '/og/van.jpg', ogImageAltAr: 'فئة فان للمجموعات الكبيرة من الوكيل لخدمات الليموزين',
  },
  luxury: {
    key: 'luxury', slug: 'luxury', path: '/services/luxury', nameAr: 'لاكجري', nameEn: 'Luxury',
    seoTitle: 'ليموزين لاكجري مرسيدس S-Class من الإسكندرية | الوكيل',
    metaDescription: 'خدمة ليموزين Luxury بسيارة Mercedes-Benz S-Class 2026 باللون الأسود. تُراجع ملاءمة السعة وتفاصيل الرحلة والسعر قبل تأكيد الحجز.',
    ogTitle: 'ليموزين Luxury مرسيدس S-Class | Al Wakeel Limousine',
    ogDescription: 'فئة Luxury للانتقالات الخاصة بسيارة Mercedes-Benz S-Class 2026 السوداء، بعرض سعر وفق تفاصيل الطلب.',
    ogImagePath: '/og/luxury.jpg', ogImageAltAr: 'فئة لاكجري من الوكيل لخدمات الليموزين',
  },
};

export const CATEGORY_KEY_TO_SLUG: Record<ServiceCategoryKey, ServiceCategorySlug> = {
  sedan_comfort: 'sedan-comfort',
  suv_premium: 'premium',
  mini_van: 'mini-van',
  mini_van_premium: 'mini-van-premium',
  van: 'van',
  luxury: 'luxury',
};

export const ALL_SERVICE_SLUGS: ServiceCategorySlug[] = [
  'sedan-comfort',
  'premium',
  'mini-van',
  'mini-van-premium',
  'van',
  'luxury',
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

export function buildHomeSchemaGraph(siteOriginInput?: string | null): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const businessId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LocalBusiness',
        '@id': businessId,
        name: 'Al Wakeel Limousine | الوكيل لخدمات الليموزين',
        url: `${origin}/`,
        image: `${origin}${HOME_SEO.ogImagePath}`,
        description:
          'خدمات ليموزين وتنقل خاص تنفيذي من الإسكندرية إلى مطار برج العرب ومطار القاهرة ومطار سفنكس والساحل الشمالي.',
        telephone: '+201000053774',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'أبراج قمراية – رشدي – طريق الجيش',
          addressLocality: 'الإسكندرية',
          addressCountry: 'EG',
        },
        areaServed: [
          { '@type': 'City', name: 'الإسكندرية' },
          { '@type': 'Airport', name: 'مطار برج العرب الدولي' },
          { '@type': 'Airport', name: 'مطار القاهرة الدولي' },
          { '@type': 'Airport', name: 'مطار سفنكس الدولي' },
          { '@type': 'Place', name: 'الساحل الشمالي' },
        ],
        hasOfferCatalog: {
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
              url: `${origin}${entry.path}`,
              provider: { '@id': businessId },
            };
          }),
        },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: 'Al Wakeel Limousine',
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

export function buildServiceCategorySchemaGraph(
  slug: ServiceCategorySlug,
  siteOriginInput?: string | null
): Record<string, unknown> {
  const origin = resolveSiteOrigin(siteOriginInput);
  const entry = SERVICE_SEO_CATALOG[slug];
  const pageUrl = `${origin}${entry.path}`;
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
    areaServed: ['الإسكندرية', 'مطار برج العرب الدولي', 'مطار القاهرة الدولي', 'مطار سفنكس الدولي', 'الساحل الشمالي'],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LocalBusiness',
        '@id': businessId,
        name: 'Al Wakeel Limousine | الوكيل لخدمات الليموزين',
        url: `${origin}/`,
        telephone: '+201000053774',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'أبراج قمراية – رشدي – طريق الجيش',
          addressLocality: 'الإسكندرية',
          addressCountry: 'EG',
        },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: 'Al Wakeel Limousine',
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
    ],
  };
}
