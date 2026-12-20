import { ServiceCategoryKey } from '../types.ts';
import { COMPANY_WHATSAPP_NUMBER } from '../lib/companyContact';
import { COMPANY_SEO } from '../lib/companyInfo';
import { DAILY_RENTAL_FARES } from '../../shared/pricing-fares.js';

export type ServiceCategorySlug =
  | 'sedan-comfort'
  | 'premium'
  | 'mini-van'
  | 'mini-van-premium'
  | 'van';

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
  staticContent: {
    paragraphs: string[];
    faqs: Array<{ question: string; answer: string }>;
  };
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
  title: 'ليموزين مطار الإسكندرية الدولي (برج العرب سابقًا) والمطارات | الوكيل',
  metaDescription:
    'احجز انتقالًا خاصًا من الإسكندرية إلى مطار الإسكندرية الدولي (برج العرب سابقًا) ومطارات القاهرة وسفنكس والعلمين الدولي والساحل الشمالي. اختر الفئة حسب الركاب والحقائب وراجع السعر قبل إرسال الطلب.',
  ogTitle: 'ليموزين مطار الإسكندرية الدولي (برج العرب سابقًا) والمطارات | Al Wakeel Limousine',
  ogDescription:
    'انتقال خاص من الإسكندرية إلى مطار الإسكندرية الدولي المعروف سابقًا ببرج العرب، ومطارات القاهرة وسفنكس والعلمين والوجهات الساحلية. اختر الفئة وفق الركاب والحقائب وراجع السعر قبل إرسال الطلب.',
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
      'ليموزين سيدان من الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين DBB، حتى 3 ركاب و3 حقائب. راجع السعر قبل الحجز.',
    ogTitle: 'سيدان خاصة للمطار حتى 3 ركاب | Al Wakeel Limousine',
    ogDescription:
      'رحلة خاصة للأفراد والمجموعات الصغيرة من الإسكندرية إلى المطارات، مع سعة واضحة وسعر للمسارات المعتمدة قبل تأكيد الطلب.',
    ogImagePath: '/og/sedan-comfort.jpg',
    ogImageAltAr: 'فئة سيدان مريحة للتنقل الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        'إذا كانت رحلتك فردية أو مع مرافقين، تمنحك فئة السيدان سيارة خاصة لكم وحدكم دون مشاركة الرحلة مع ركاب آخرين، وتناسب حتى 3 ركاب و3 حقائب.',
        'يمكن اختيارها لرحلات الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين الدولي (DBB)، وللانتقالات الخاصة الأخرى التي يتيحها التطبيق. يظهر السعر المعتمد عندما يكون المسار مسعّرًا، وتحتاج المسارات غير المدرجة إلى مراجعة وعرض سعر.',
        'قبل إرسال الطلب، أدخل العدد الفعلي للركاب والحقائب وموعد التحرك ونقطة الوصول. إذا تجاوزت الأمتعة أو الركاب حدود الفئة، راجع الفئة البديلة التي تناسب السعة.',
        'يختار العميل فئة الخدمة وليس موديل سيارة بعينه؛ وتحدد الشركة السيارة المتاحة داخل الفئة وفق التوافر ومتطلبات الرحلة، ويُعتمد أي تخصيص خاص عند تأكيد الحجز.'
      ],
      faqs: [
        { question: 'كم راكبًا وحقيبة تستوعب فئة سيدان مريحة؟', answer: 'تناسب الفئة من راكب واحد حتى 3 ركاب و3 حقائب كحد أقصى. وعند تجاوز أي من الحدين، تُراجع فئة أخرى تتوافق مع السعة المطلوبة.' },
        { question: 'هل يظهر سعر ثابت لرحلات المطار؟', answer: 'يظهر السعر عندما يكون المسار مدرجًا ضمن الأسعار المعتمدة. أما المسارات غير المدرجة فتحتاج إلى مراجعة تفاصيلها قبل إرسال عرض السعر.' },
        { question: 'هل أحجز موديل سيارة محددًا؟', answer: 'الحجز يكون لفئة سيدان مريحة، وتخصص الشركة السيارة الفعلية المتاحة من المستوى نفسه وفق التوافر ومتطلبات الرحلة.' }
      ]
    },
  },
  premium: {
    key: 'suv_premium',
    slug: 'premium',
    path: '/services/premium',
    nameAr: 'بريميوم',
    nameEn: 'Premium',
    seoTitle: 'ليموزين بريميوم من الإسكندرية إلى المطارات | الوكيل',
    metaDescription:
      'ليموزين بريميوم من الإسكندرية للمطارات، بسعة حتى 3 ركاب و4 حقائب أو 4 ركاب و1–3 حقائب أو 5 ركاب وحقيبة واحدة. السعر حسب المسار.',
    ogTitle: 'فئة بريميوم بمساحة أوسع للركاب والحقائب | Al Wakeel Limousine',
    ogDescription:
      'اختر فئة بريميوم لرحلتك الخاصة من الإسكندرية إلى المطارات أو بين المدن، وفق حدود السعة المعتمدة وسعر المسار الظاهر بالتطبيق.',
    ogImagePath: '/og/premium.jpg',
    ogImageAltAr: 'فئة بريميوم للتنقل التنفيذي الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        'فئة بريميوم مخصصة لمن يحتاج مساحة أوسع في الانتقال الخاص من الإسكندرية إلى المطارات أو بين المدن. وتسمح قواعد السعة بترتيب حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب (وفق الفئة المتاحة التي تطابق السعة)، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
        'تفيد هذه الفئة العائلات الصغيرة أو مجموعات السفر التي تحتاج إلى مساحة إضافية مقارنة بالسيدان. ويُراجع عدد الركاب والحقائب معًا قبل اعتماد الاختيار، لأن المقاعد وحدها لا تحدد المساحة المتاحة للأمتعة.',
        'يمكن استخدام الفئة في رحلات مطار الإسكندرية الدولي (برج العرب سابقًا) ومطار القاهرة ومطار سفنكس ومطار العلمين الدولي (DBB)، والانتقالات الأخرى التي يتيحها التطبيق. يظهر السعر المعتمد للمسارات المسعّرة، بينما تخضع المسارات غير المدرجة لمراجعة منفصلة.',
        'لا يعني اختيار فئة بريميوم حجز موديل بعينه؛ تتولى الشركة تخصيص السيارة المتاحة المناسبة داخل الفئة وفق السعة والتوافر ومتطلبات الرحلة، وأي اتفاق خاص يثبت عند تأكيد الحجز.'
      ],
      faqs: [
        { question: 'ما سعة فئة بريميوم؟', answer: 'تستوعب حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب وفق الفئة المتاحة التي تطابق السعة، أو 5 ركاب مع حقيبة واحدة كحد أقصى، وفق حدود السعة المعتمدة.' },
        { question: 'هل فئة بريميوم مناسبة لرحلات المطارات؟', answer: 'نعم، يمكن اختيارها للمسارات المتاحة من الإسكندرية إلى المطارات، ويظهر السعر المعتمد عندما يكون المسار مدرجًا في التطبيق.' },
        { question: 'هل يمكن طلب سيارة بموديل محدد؟', answer: 'الأصل هو حجز فئة بريميوم، أما تخصيص سيارة بعينها فيحتاج إلى اتفاق صريح مع الشركة قبل تأكيد الحجز.' }
      ]
    },
  },
  'mini-van': {
    key: 'mini_van',
    slug: 'mini-van',
    path: '/services/mini-van',
    nameAr: 'ميني فان',
    nameEn: 'Mini Van',
    seoTitle: 'ليموزين ميني فان للعائلات والمجموعات من الإسكندرية | الوكيل',
    metaDescription:
      'ميني فان خاص للعائلات والمجموعات من الإسكندرية إلى المطارات والوجهات. تتحدد الفئة حسب عدد الركاب والحقائب، ويُراجع السعر وفق المسار.',
    ogTitle: 'ميني فان للعائلات والمجموعات | Al Wakeel Limousine',
    ogDescription:
      'اجمع مجموعتك في رحلة واحدة عندما تسمح السعة. يوازن نظام الحجز بين عدد الركاب والحقائب ويعرض السعر بعد مراجعة تفاصيل المسار.',
    ogImagePath: '/og/mini-van.jpg',
    ogImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        'فئة ميني فان مناسبة للعائلات والمجموعات التي تحتاج إلى جمع الركاب والأمتعة في سيارة واحدة. وتسمح قواعد السعة بترتيب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
        'تساعد هذه الفئة على تنظيم رحلات المطار والانتقالات الخاصة عندما تكون مساحة الأمتعة عاملًا أساسيًا في الاختيار. ويجب إدخال العدد الحقيقي للركاب والحقائب، بما في ذلك الحقائب كبيرة الحجم، حتى تتم مراجعة الملاءمة بدقة.',
        'تتوفر رحلات من الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين الدولي (DBB) والوجهات الأخرى المتاحة. ويظهر السعر للمسارات المعتمدة، أما المسارات التي لا يظهر لها سعر فتحتاج إلى عرض سعر بعد مراجعة التفاصيل.',
        'تحدد الشركة السيارة الفعلية المتاحة ضمن فئة ميني فان بحسب السعة والتوافر وقت التنفيذ. ولا يعني اختيار الفئة ضمان موديل محدد ما لم يتم الاتفاق على ذلك كتابةً قبل تأكيد الحجز.'
      ],
      faqs: [
        { question: 'ما سعة فئة ميني فان؟', answer: 'تستوعب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى، وفق حدود السعة المعتمدة.' },
        { question: 'هل تصلح ميني فان للعائلات ورحلات المطار؟', answer: 'نعم، صُممت للمجموعات والعائلات التي تحتاج مساحة إضافية للحقائب، مع مراجعة الوجهة والموعد والتوافر قبل التأكيد.' },
        { question: 'كيف أعرف السعر؟', answer: 'يظهر السعر عندما يكون المسار مدرجًا، وإلا يمكن إرسال تفاصيل الرحلة لمراجعة التكلفة وتقديم عرض سعر قبل تأكيد الحجز.' }
      ]
    },
  },
  'mini-van-premium': {
    key: 'mini_van_premium',
    slug: 'mini-van-premium',
    path: '/services/mini-van-premium',
    nameAr: 'ميني فان فخمة',
    nameEn: 'Premium Mini Van',
    seoTitle: 'ليموزين ميني فان فخمة من الإسكندرية | الوكيل',
    metaDescription:
      'ليموزين ميني فان فخمة من الإسكندرية للرحلات الخاصة، بسعة 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة. أرسل تفاصيل المسار لعرض سعر.',
    ogTitle: 'ميني فان فخمة لضيافة خاصة | Al Wakeel Limousine',
    ogDescription:
      'مقصورة ضيافة مستقلة بسعة 3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة كحد أقصى، مع تحديد السعر بعد مراجعة تفاصيل الرحلة.',
    ogImagePath: '/og/mini-van-premium.jpg',
    ogImageAltAr: 'فئة ميني فان فخمة من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        'فئة ميني فان فخمة مخصصة للعائلات والمجموعات التي تبحث عن مقصورة أوسع وتجربة انتقال أكثر خصوصية. وتسمح قواعد السعة بترتيب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
        'تُراجع تفاصيل الرحلة والموعد والوجهة وعدد الركاب والحقائب قبل تحديد السعر، لأن هذه الفئة تعتمد على مراجعة تفاصيل الطلب بدل افتراض سعر موحد لكل المسارات.',
        'يمكن طلب الفئة لرحلات المطارات، ومنها مطار العلمين الدولي (DBB)، والانتقالات الخاصة بين المدن والوجهات المتاحة. أرسل نقطة التحرك والوجهة والتاريخ والوقت، ثم راجع عرض السعر الذي يتم توضيحه قبل تأكيد الحجز.',
        'يكون الحجز لفئة ميني فان فخمة وليس لموديل سيارة بعينه. وتحدد الشركة السيارة الفعلية المناسبة والمتاحة وفق السعة ومتطلبات الرحلة، مع مراعاة أي تخصيص يتم الاتفاق عليه صراحةً.'
      ],
      faqs: [
        { question: 'ما شروط سعة ميني فان فخمة؟', answer: 'تتاح 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. التركيبات الأخرى تحتاج إلى مراجعة فئة بديلة.' },
        { question: 'هل يظهر سعر ثابت لهذه الفئة؟', answer: 'يُحدد السعر بعد مراجعة المسار والتوقيت وتفاصيل الرحلة، ثم يوضح للعميل قبل اعتماد الحجز.' },
        { question: 'كيف أطلب ميني فان فخمة؟', answer: 'أدخل نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب، ثم أرسل الطلب لمراجعة التوافر والسعر قبل تأكيد الرحلة.' }
      ]
    },
  },
  van: {
    key: 'van',
    slug: 'van',
    path: '/services/van',
    nameAr: 'فان',
    nameEn: 'Van',
    seoTitle: 'ليموزين فان للمجموعات من الإسكندرية | الوكيل',
    metaDescription:
      'خدمة فان خاصة من الإسكندرية إلى المطارات، ومنها مطار العلمين الدولي (DBB)، والرحلات الجماعية، بسعة تصل إلى 10 ركاب و10 حقائب. أرسل تفاصيل المسار لعرض سعر.',
    ogTitle: 'فان للمجموعات | Al Wakeel Limousine',
    ogDescription:
      'مساحة واسعة للمجموعات والحقائب حتى 10 ركاب و10 حقائب، مع مراجعة السعر وفق تفاصيل الرحلة.',
    ogImagePath: '/og/al-wakeel-home.jpg',
    ogImageAltAr: 'فئة فان للمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        'فئة فان مخصصة للمجموعات والرحلات التي تحتاج إلى مساحة أكبر للركاب والحقائب في انتقال واحد. وتصل السعة المدرجة إلى 10 ركاب و10 حقائب، مع ضرورة مراجعة أحجام الأمتعة وتفاصيل الرحلة.',
        'تساعد هذه الفئة على تنسيق انتقال العائلات الكبيرة أو مجموعات السفر إلى المطارات والوجهات السياحية وبين المدن، عندما تكون السيارة الصغيرة غير مناسبة للعدد أو الأمتعة.',
        'تحتاج رحلات الفان إلى مراجعة المسار والموعد ومدة الخدمة ونقطة التحرك والوجهة قبل تحديد التكلفة. أرسل تفاصيل الرحلة للحصول على عرض سعر واضح قبل تأكيد الحجز.',
        'يختار العميل فئة فان، بينما تحدد الشركة السيارة الفعلية المتاحة التي تلائم السعة ومتطلبات التنفيذ. ويجب إبلاغ الشركة بأي حقائب كبيرة أو متطلبات خاصة قبل اعتماد الطلب.'
      ],
      faqs: [
        { question: 'كم راكبًا وحقيبة تستوعب فئة فان؟', answer: 'تصل السعة المدرجة إلى 10 ركاب و10 حقائب، ويجب مراجعة أحجام الأمتعة وتفاصيل الرحلة قبل التأكيد.' },
        { question: 'هل سعر الفان ثابت لكل المسارات؟', answer: 'لا، يتم تحديد السعر وفق المسار والموعد ومدة الخدمة والتفاصيل المطلوبة، ثم يقدم عرض سعر قبل تأكيد الحجز.' },
        { question: 'هل يمكن حجز فان للمطار أو الرحلات الجماعية؟', answer: 'يمكن طلب الفئة للمطارات والرحلات الجماعية والانتقالات بين المدن، وفق التوافر والسعة المناسبة.' }
      ]
    },
  },
};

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
    alternateName: COMPANY_SEO.nameEn,
    url: `${origin}/`,
    image: `${origin}${HOME_SEO.ogImagePath}`,
    description:
      'خدمات ليموزين وتنقل خاص تنفيذي من الإسكندرية إلى مطارات برج العرب والقاهرة وسفنكس والعلمين الدولي DBB والساحل الشمالي.',
    telephone: COMPANY_WHATSAPP_NUMBER,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'أبراج قمراية – رشدي – طريق الجيش',
      addressLocality: 'الإسكندرية',
      addressCountry: 'EG',
    },
    areaServed: [
      { '@type': 'City', name: 'الإسكندرية' },
      { '@type': 'Airport', name: 'مطار الإسكندرية الدولي', alternateName: 'مطار برج العرب الدولي' },
      { '@type': 'Airport', name: 'مطار القاهرة الدولي' },
      { '@type': 'Airport', name: 'مطار سفنكس الدولي' },
      { '@type': 'Airport', name: 'مطار العلمين الدولي', iataCode: 'DBB', icaoCode: 'HEAL' },
      { '@type': 'Place', name: 'الساحل الشمالي' },
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: COMPANY_WHATSAPP_NUMBER,
      areaServed: 'EG',
      availableLanguage: ['ar', 'en'],
    },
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
    areaServed: ['الإسكندرية', 'مطار الإسكندرية الدولي (برج العرب سابقًا)', 'مطار القاهرة الدولي', 'مطار سفنكس الدولي', 'مطار العلمين الدولي (DBB)', 'الساحل الشمالي'],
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
