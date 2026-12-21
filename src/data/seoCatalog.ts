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
  title: 'ليموزين الإسكندرية | سيارات خاصة للمطارات والانتقالات بين المدن – الوكيل',
  metaDescription:
    'ليموزين الإسكندرية من الوكيل: سيارات خاصة للمشاوير والانتقالات بين المدن، وتوصيل واستقبال مطار برج العرب والقاهرة وسفنكس والعلمين. اختر الفئة حسب الركاب والحقائب وراجع السعر قبل تأكيد الرحلة.',
  ogTitle: 'ليموزين الإسكندرية للمطارات والانتقالات الخاصة | Al Wakeel Limousine',
  ogDescription:
    'خدمات ليموزين الإسكندرية بسيارات خاصة للمطارات والانتقالات بين المدن. برج العرب والقاهرة والعلمين والساحل الشمالي، مع فئات تناسب الركاب والحقائب ومراجعة واضحة للسعر قبل التأكيد.',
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
    seoTitle: 'سيارة خاصة من الإسكندرية إلى مطار برج العرب والقاهرة | سيدان الوكيل',
    metaDescription:
      'سيارة سيدان خاصة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة، حتى 3 ركاب و3 حقائب. اطلب التوصيل أو الاستقبال وراجع السعر المعتمد للمسار قبل التأكيد.',
    ogTitle: 'سيدان خاصة للمطار حتى 3 ركاب | Al Wakeel Limousine',
    ogDescription:
      'رحلة خاصة للأفراد والمجموعات الصغيرة من الإسكندرية إلى المطارات، مع سعة واضحة وسعر للمسارات المعتمدة قبل تأكيد الطلب.',
    ogImagePath: '/og/sedan-comfort.jpg',
    ogImageAltAr: 'فئة سيدان مريحة للتنقل الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "تختار فئة سيدان مريحة عندما تكون الرحلة لشخص واحد أو مجموعة صغيرة، وتريد سيارة خاصة لكم دون مشاركة مع ركاب آخرين. الحد المعتمد يصل إلى 3 ركاب و3 حقائب؛ لذلك فهي مناسبة عندما تكون الحمولة محدودة ولا تحتاج إلى مركبة أكبر. ابدأ بعدد الأشخاص والحقائب الفعليين، لا بعدد المقاعد فقط.",
        "تُستخدم السيدان في انتقالات المطارات والرحلات الخاصة المتاحة من الإسكندرية. عند اختيار المطار، تأكد من الاسم الوارد في التذكرة: مطار برج العرب (مطار الإسكندرية الدولي) يختلف عن مطار القاهرة وسفنكس والعلمين، ولكل منها مساره وسعره. تحديد المطار الصحيح من البداية يمنع الخلط بين المسارات والأسعار.",
        "يعرض الموقع السعر المعتمد عندما يكون المسار والفئة مدرجين في قائمة الأسعار. إذا لم تظهر قيمة، يمكنك إرسال تفاصيل الرحلة لطلب عرض سعر؛ ولا يعني ذلك تطبيق سعر مسار آخر. راجع الاتجاه ونقطة الاستلام والوجهة والموعد قبل إرسال الطلب، لأن اختلاف العنوان قد يغير طبيعة الرحلة.",
        "الحجز يكون لفئة سيدان مريحة، وليس لموديل محدد تلقائيًا. تحدد الشركة السيارة المتاحة ضمن الفئة وفق التوافر ومتطلبات التنفيذ، وأي طلب خاص بموديل معين يحتاج إلى اتفاق صريح قبل التأكيد. بعد إرسال الطلب تتم مراجعة التفاصيل والسعر والتوافر، ثم يُعتمد الحجز بعد قبول الشركة والاتفاق معك.",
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
    seoTitle: 'سيارة خاصة من الإسكندرية إلى القاهرة والمطارات | بريميوم الوكيل',
    metaDescription:
      'سيارة خاصة من الإسكندرية إلى القاهرة أو مطار القاهرة بفئة بريميوم ومساحة أوسع للركاب والحقائب. راجع حدود السعة والسعر المعتمد أو اطلب عرض سعر قبل التأكيد.',
    ogTitle: 'فئة بريميوم بمساحة أوسع للركاب والحقائب | Al Wakeel Limousine',
    ogDescription:
      'اختر فئة بريميوم لرحلتك الخاصة من الإسكندرية إلى المطارات أو بين المدن، وفق حدود السعة المعتمدة وسعر المسار الظاهر بالتطبيق.',
    ogImagePath: '/og/premium.jpg',
    ogImageAltAr: 'فئة بريميوم للتنقل التنفيذي الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "فئة بريميوم موجهة لمن لا تكفيه حدود السيدان ويريد مساحة أوسع ضمن سيارة خاصة. لا تعتمد على وصف الفئة وحده؛ فالسعة مرتبطة بتركيبة الركاب والحقائب: حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. النموذج يعرض الاختيار المتوافق مع البيانات المدخلة.",
        "تكون بريميوم اختيارًا مناسبًا للعائلة الصغيرة أو مجموعة السفر التي تحتاج مساحة إضافية، وكذلك للانتقالات التنفيذية الخاصة. لكن لا تفترض أن كل سيارة داخل الفئة تقدم التركيبة نفسها؛ أدخل العدد الحقيقي للركاب والحقائب، بما فيها القطع كبيرة الحجم، واترك للنظام مراجعة الأهلية قبل إرسال الطلب.",
        "تتاح الفئة لمسارات المطارات والانتقالات الخاصة التي يدعمها الموقع. يظهر السعر المعتمد عندما يكون المسار مسجلًا لهذه الفئة، أما المسارات غير المدرجة فتحتاج إلى عرض سعر بعد مراجعة العنوان والموعد والحمولة. سعر السيدان لا ينتقل تلقائيًا إلى بريميوم، كما أن سعر المطار لا ينطبق على عنوان داخل المدينة.",
        "تختار فئة بريميوم، بينما يتم تحديد السيارة الفعلية وفق التوافر والسعة ومتطلبات الرحلة. الصور توضح طبيعة الفئة ولا تمثل وعدًا بتخصيص موديل بعينه. بعد إرسال الطلب تراجع الشركة تفاصيل المسار والتوافر والسعر، ويصبح الحجز مؤكدًا بعد قبول الطلب والاتفاق على تفاصيل التنفيذ.",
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
    seoTitle: 'ميني فان خاصة لاستقبال وتوصيل المطارات من الإسكندرية | الوكيل',
    metaDescription:
      'ميني فان خاصة للعائلات والحقائب الأكبر في رحلات مطار برج العرب ومطار العلمين والمطارات المتاحة من الإسكندرية. راجع سعة الركاب والأمتعة واطلب عرض السعر قبل التأكيد.',
    ogTitle: 'ميني فان للعائلات والمجموعات | Al Wakeel Limousine',
    ogDescription:
      'اجمع مجموعتك في رحلة واحدة عندما تسمح السعة. يوازن نظام الحجز بين عدد الركاب والحقائب ويعرض السعر بعد مراجعة تفاصيل المسار.',
    ogImagePath: '/og/mini-van.jpg',
    ogImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "ميني فان فئة مستقلة عندما تكون مساحة الأمتعة هي العامل الحاسم في اختيار المركبة. السعة المعتمدة ليست رقمًا عامًا لكل الحالات؛ فهي 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. لذلك أدخل عدد الركاب والحقائب معًا، ولا تفترض أن زيادة عدد المقاعد تعني إمكانية حمل العدد نفسه من الحقائب.",
        "تخدم الفئة العائلات والمجموعات الصغيرة في انتقالات المطارات والرحلات الخاصة التي تتطلب مساحة أمتعة أكبر من السيدان. اذكر الحقائب كبيرة الحجم أو عربات الأطفال أو أي قطعة غير معتادة ضمن تفاصيل الطلب، لأن الحجم الفعلي قد يؤثر في ملاءمة الحمولة حتى لو كان عدد الحقائب ضمن الحد.",
        "يُحدد السعر بعد مراجعة تفاصيل المسار والموعد والحمولة، ولا يُفترض سعر موحد لكل الوجهات. أرسل نقطة التحرك والعنوان النهائي والاتجاه والتاريخ والوقت، ثم راجع عرض السعر الذي توضحه الشركة قبل التأكيد. لا تستخدم سعر فئة أخرى أو مسار آخر باعتباره تكلفة ميني فان.",
        "اختيار ميني فان يعني حجز الفئة لا ضمان موديل سيارة بعينه. تحدد الشركة المركبة المتاحة وفق السعة والتوافر ومتطلبات الرحلة. وإذا لم تتوافق تركيبة الركاب والحقائب مع حدود الفئة، راجع فئة بديلة بدل تقسيم الأمتعة أو افتراض قبول حمولة لم يعتمدها النظام.",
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
    seoTitle: 'ميني فان فخمة لاستقبال مطار القاهرة وبرج العرب | الوكيل',
    metaDescription:
      'ميني فان فخمة لاستقبال ضيوفك من مطار القاهرة أو برج العرب أو العلمين، مع سعة محددة للركاب والحقائب ومراجعة التوافر والسعر قبل التأكيد.',
    ogTitle: 'ميني فان فخمة لضيافة خاصة | Al Wakeel Limousine',
    ogDescription:
      'مقصورة ضيافة مستقلة بسعة 3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة كحد أقصى، مع تحديد السعر بعد مراجعة تفاصيل الرحلة.',
    ogImagePath: '/og/mini-van-premium.jpg',
    ogImageAltAr: 'فئة ميني فان فخمة من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "ميني فان فخمة فئة ضيافة مستقلة، وليست مجرد ميني فان بعدد مقاعد أكبر. تُختار عندما يكون مستوى المقصورة والانطباع عند استقبال ضيف أو تنفيذ انتقال خاص جزءًا من قرارك. وتظل السعة محددة: 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى؛ فلا تتجاوز هذه الحدود اعتمادًا على وصف الفئة.",
        "يمكن طلبها لاستقبال ضيوف الشركات والعائلات الصغيرة ورحلات الأعمال والانتقالات الخاصة من المطارات. إذا كان الاستقبال مرتبطًا برحلة جوية، أرسل اسم المطار ورقم الرحلة وموعد الوصول وشركة الطيران متى توفرت، وحدد عنوان النزول النهائي؛ فالمطار ليس بالضرورة الوجهة الأخيرة للضيف.",
        "السعر لا يُفترض مسبقًا لهذه الفئة؛ تراجع الشركة نقطة التحرك والوجهة والموعد والحمولة والتوافر ثم توضح عرض السعر قبل تأكيد الحجز. هذا يتيح لك معرفة التكلفة قبل الالتزام، ويمنع الخلط بين سعر فئة أخرى أو مسار مختلف.",
        "الحجز لفئة ميني فان فخمة، والصور المعروضة مرجع لطبيعة المقصورة وليست تعهدًا بتخصيص موديل بعينه. إذا كان لديك شرط محدد يتعلق بالمركبة أو تجهيزاتها، اذكره قبل الإرسال حتى تتم مراجعة إمكانية توفيره والاتفاق عليه صراحةً قبل اعتماد الرحلة.",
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
    seoTitle: 'فان خاصة للمجموعات إلى مطار القاهرة وبرج العرب والعلمين | الوكيل',
    metaDescription:
      'فان خاصة للمجموعات حتى 10 ركاب و10 حقائب في رحلات مطار القاهرة وبرج العرب والعلمين والانتقالات بين المدن. أرسل المسار والموعد والحمولة لمراجعة عرض السعر قبل التأكيد.',
    ogTitle: 'فان للمجموعات | Al Wakeel Limousine',
    ogDescription:
      'مساحة واسعة للمجموعات والحقائب حتى 10 ركاب و10 حقائب، مع مراجعة السعر وفق تفاصيل الرحلة.',
    ogImagePath: '/og/al-wakeel-home.jpg',
    ogImageAltAr: 'فئة فان للمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "فئة Van مخصصة للمجموعات الأكبر التي يصعب جمعها في فئات السيدان أو الميني فان. تصل السعة المعتمدة إلى 10 ركاب و10 حقائب، لكن العدد وحده لا يكفي للحكم على الملاءمة؛ فالأحجام غير المعتادة والحقائب الكبيرة قد تغير المساحة المطلوبة. اجمع بيانات المجموعة والأمتعة قبل طلب عرض السعر.",
        "تكون الفئة عملية عندما يحتاج فريق عمل أو عائلة كبيرة أو مجموعة ضيوف إلى الانتقال معًا في رحلة خاصة واحدة. اذكر ما إذا كان هناك أطفال أو معدات أو حقائب كبيرة، وحدد ترتيب نقاط الاستلام والنزول والتوقفات. هذه المعلومات تساعد على تقدير احتياج الرحلة بدل تقديم سعر على افتراض أن جميع المجموعات متشابهة.",
        "يُراجع السعر وفق المسار والموعد ومدة الخدمة والحمولة ونقاط التوقف، ثم يوضح عرض السعر قبل تأكيد الحجز. لا يوجد سعر موحد لكل الرحلات الجماعية، ولا يصح نقل سعر رحلة سيدان أو مطار إلى خدمة Van. أرسل العنوانين بدقة، وإذا كانت الرحلة ذهابًا وعودة فحدد توقيت كل اتجاه.",
        "الحجز يكون لفئة Van، وتحدد الشركة المركبة الفعلية المناسبة والمتاحة وفق السعة ومتطلبات التنفيذ. لا تعتبر الصورة أو اسم المركبة في الصفحة تأكيدًا لموديل محدد. بعد المراجعة تتلقى تفاصيل السعر والتوافر، ويصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على جميع تفاصيل الرحلة.",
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
