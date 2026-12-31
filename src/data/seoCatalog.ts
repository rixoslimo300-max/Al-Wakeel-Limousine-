import { ServiceCategoryKey } from '../types.ts';
import { COMPANY_WHATSAPP_NUMBER } from '../lib/companyContact';
import { COMPANY_ADDRESS_STREET_AR, COMPANY_CITY_AR, COMPANY_EMAILS, COMPANY_LEGAL_NAME_AR, COMPANY_LINKEDIN_URL, COMPANY_PREVIOUS_ADDRESS_AR, COMPANY_SEO } from '../lib/companyInfo';
import { DAILY_RENTAL_FARES } from '../../shared/pricing-fares.js';
import { SITE_ORIGIN } from '../../config/site-origin.mjs';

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

export const SERVICE_SEO_CATALOG: Record<ServiceCategorySlug, ServiceSeoEntry> = {
  'sedan-comfort': {
    key: 'sedan_comfort',
    slug: 'sedan-comfort',
    path: '/services/sedan-comfort',
    nameAr: 'سيدان مريحة',
    nameEn: 'Comfort Sedan',
    seoTitle: "سيدان خاصة من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    metaDescription: "احجز سيارة سيدان خاصة من الإسكندرية إلى مطار برج العرب أو القاهرة، أو اطلب استقبالًا من المطار. حتى 3 ركاب و3 حقائب، مع سعر المسار المعتمد قبل تأكيد الرحلة.",
    ogTitle: "سيدان خاصة من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    ogDescription: "توصيل واستقبال مطارات بسيارة سيدان خاصة حتى 3 ركاب و3 حقائب. حدّد الوجهة والاتجاه والحمولة وراجع السعر قبل التأكيد.",
    ogImagePath: '/og/sedan-comfort.jpg',
    ogImageAltAr: 'فئة سيدان مريحة للتنقل الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "تكون السيدان المريحة اختيارًا منطقيًا عندما تكون الرحلة لشخص واحد أو اثنين أو ثلاثة، وتكون الحقائب ضمن الحد المعتمد للفئة: حتى 3 ركاب و3 حقائب. أنت تحجز سيارة خاصة لرحلتك، لا مقعدًا داخل سيارة مشتركة؛ لذلك تناسب انتقالًا من عنوانك في الإسكندرية إلى المطار أو إلى وجهة خاصة متاحة.",
        "لا تحسب السعة بعدد المقاعد فقط. حقيبة سفر كبيرة تختلف عن حقيبة يد، وقد تشغل عربة طفل أو قطعة أمتعة غير معتادة مساحة إضافية. أدخل العدد الفعلي للركاب والحقائب، واذكر القطع الكبيرة قبل إرسال الطلب. إذا تجاوزت الحمولة حد السيدان، فالأفضل مراجعة بريميوم أو ميني فان بدل افتراض أن كل الأمتعة ستناسب السيارة.",
        "في رحلات المطارات من الإسكندرية، يمكن استخدام السيدان على المسارات التي لها سعر معتمد في النظام، ومنها مطار برج العرب (مطار الإسكندرية الدولي) ومطار القاهرة ومطار سفنكس. أما مطار العلمين DBB والوجهات أو التركيبات غير المدرجة، فتحتاج إلى مراجعة وعرض سعر؛ لا يُنقل سعر مطار إلى مطار آخر.",
        "إذا كانت وجهتك مطار برج العرب، اكتب العنوان الدقيق ووقت التحرك، أو أرسل رقم الرحلة وموعد الوصول عند طلب الاستقبال. وإذا كانت وجهتك مطار القاهرة، أضف مبنى الركاب كما يظهر في التذكرة. تحديد المطار الصحيح مهم لأن برج العرب والقاهرة وسفنكس والعلمين وجهات مختلفة، ولكل منها مسار مستقل.",
        "يعرض نموذج الحجز السعر المعتمد عندما يكون المسار والفئة مسعّرين. إذا لم تظهر قيمة، أرسل تفاصيل الرحلة لتحصل على عرض قبل التأكيد. السعر الظاهر يخص الاتجاه والفئة المحددين؛ وإذا كنت تريد الذهاب والعودة، أدخل بيانات كل اتجاه وموعده بصورة مستقلة حتى تتم مراجعة الرحلتين.",
        "الحجز يكون لفئة سيدان مريحة، وليس لموديل محدد تلقائيًا. السيارة الفعلية تُحدد وفق التوافر ومتطلبات الرحلة، وأي طلب لموديل بعينه يحتاج إلى اتفاق صريح قبل التأكيد. بعد إرسال الطلب تراجع الشركة العنوان والموعد والحمولة والسعر والتوافر، ولا يصبح الحجز مؤكدًا إلا بعد قبول الشركة والاتفاق معك.",
        "السيدان لا تكون الخيار الصحيح لمجرد أن عدد الركاب ثلاثة أو أقل؛ راجع شكل الحمولة أيضًا. ثلاث حقائب سفر كبيرة تختلف عن ثلاث حقائب يد، وقد تحتاج قطعة معدات أو عربة طفل إلى مساحة إضافية. إذا كان لديك شك في الحجم، اذكر أبعاد القطعة أو صفها عند طلب العرض، ولا تنتظر حتى موعد التحرك لاكتشاف أن الفئة لا تناسب الأمتعة.",
        "قبل اعتماد رحلة مطار، افصل بين وقت إقلاع الطائرة ووقت التحرك من عنوانك. أدخل وقت التحرك المطلوب، وراجع المسار والاتجاه، واترك هامشًا يناسب ظروف الطريق وإجراءات المطار. وفي رحلة العودة، أرسل بيانات الوصول والعنوان النهائي بصورة مستقلة؛ فطلب الذهاب لا ينشئ رحلة عودة تلقائيًا.",
      ],
      faqs: [
        {
          "question": "ما سعة سيدان مريحة؟",
          "answer": "حتى 3 ركاب و3 حقائب وفق حدود الفئة. إذا زادت الحمولة أو كانت هناك أمتعة كبيرة، راجع فئة أخرى قبل إرسال الطلب."
        },
        {
          "question": "هل تصلح السيدان لتوصيل مطار برج العرب أو القاهرة؟",
          "answer": "نعم، على المسارات التي يظهر لها سعر معتمد، مع تحديد المطار والاتجاه والموعد وعدد الركاب والحقائب."
        },
        {
          "question": "هل سعر السيدان ثابت لكل المطارات؟",
          "answer": "لا. لكل مسار سعره المعتمد، وبعض الوجهات مثل مطار العلمين تحتاج إلى عرض سعر بعد المراجعة."
        },
        {
          "question": "هل أستطيع اختيار موديل السيارة؟",
          "answer": "تختار فئة سيدان مريحة؛ أما السيارة الفعلية فتتحدد وفق التوافر، ولا يُضمن موديل معين إلا باتفاق صريح."
        }
      ],
    },
  },
  premium: {
    key: 'suv_premium',
    slug: 'premium',
    path: '/services/premium',
    nameAr: 'بريميوم',
    nameEn: 'Premium',
    seoTitle: "سيارة بريميوم من الإسكندرية لمطار برج العرب والقاهرة | الوكيل",
    metaDescription: "سيارة بريميوم خاصة من الإسكندرية لتوصيل أو استقبال المطارات، بمساحة أوسع وفق تركيبة الركاب والحقائب. راجع حدود السعة وسعر المسار أو اطلب عرض سعر.",
    ogTitle: "سيارة بريميوم من الإسكندرية للمطارات والانتقالات الخاصة | الوكيل",
    ogDescription: "فئة بريميوم للمسافر الذي يحتاج مساحة أوسع من السيدان. راجع سعة الركاب والحقائب والسعر المعتمد للمسار قبل إرسال طلبك.",
    ogImagePath: '/og/premium.jpg',
    ogImageAltAr: 'فئة بريميوم للتنقل التنفيذي الخاص من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "بريميوم ليست مجرد اسم لفئة أعلى؛ هي اختيار عندما لا تكفي مساحة السيدان أو عندما تحتاج إلى ترتيب مختلف للركاب والحقائب. حدود السعة المعتمدة هي: حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع حقيبة إلى 3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. يجب أن تتوافق تركيبة الركاب والحقائب مع أحد هذه الخيارات.",
        "إذا كنتم أربعة ركاب ومعكم أربع حقائب، فلا تفترض أن بريميوم تستوعب هذه التركيبة؛ الحد المنشور للفئة يحدد 4 ركاب مع 1–3 حقائب. وإذا كنتم خمسة ركاب، فالحد حقيبة واحدة. هذه الدقة تمنع اختيار فئة تبدو مناسبة من عدد المقاعد لكنها لا تناسب الأمتعة الفعلية.",
        "تُستخدم بريميوم في انتقالات المطارات من الإسكندرية، ومنها التوصيل إلى مطار برج العرب ومطار القاهرة ومطار سفنكس على المسارات التي لها أسعار معتمدة. ويظهر سعر المسار حسب الوجهة والاتجاه؛ أما مطار العلمين DBB والفئات أو المسارات غير المسعّرة فتحتاج إلى عرض سعر بعد مراجعة تفاصيل الرحلة.",
        "عند طلب استقبال مطار القاهرة أو برج العرب، أرسل رقم الرحلة وشركة الطيران وموعد الوصول والعنوان النهائي، مع عدد الركاب والحقائب. لا تكتفِ باسم المدينة؛ فالعنوان داخل الإسكندرية أو القاهرة يحدد المسار الفعلي. وإذا كانت الرحلة إلى مطار القاهرة، أضف مبنى الركاب كما يظهر في التذكرة.",
        "بريميوم مناسبة أيضًا لرحلات الأعمال والانتقالات الخاصة عندما تحتاج إلى مساحة أكبر دون الانتقال إلى فئة ميني فان. قارن أولًا بين عدد الركاب والحقائب؛ إذا كانت المجموعة أكبر أو الحمولة لا تطابق حدود بريميوم، اطلب مراجعة ميني فان أو ميني فان فخمة بدل افتراض قبول تركيبة غير معتمدة.",
        "السعر المعروض يخص المسار والفئة والاتجاه المحددين. وإذا لم تظهر قيمة، تتم مراجعة العنوان والموعد والحمولة وإرسال عرض سعر قبل الالتزام. الحجز يكون لفئة بريميوم، بينما يتحدد موديل السيارة وفق التوافر ومتطلبات التنفيذ؛ أي تخصيص لموديل بعينه يحتاج إلى اتفاق صريح.",
        "من الأمثلة التي تحتاج مراجعة قبل الحجز: أربعة ركاب مع أربع حقائب، أو خمسة ركاب مع حقيبتين. هاتان التركيبتان لا تطابقان حدود بريميوم المنشورة، حتى لو كان عدد المقاعد يبدو كافيًا. ابدأ بمطابقة كل عدد مع مصفوفة السعة، ثم قارن الفئات الأخرى إذا لم تنطبق الشروط؛ فالتصنيف الصحيح يحميك من تعديل متأخر في نوع السيارة أو السعر.",
        "إذا كان الانتقال مرتبطًا باجتماع أو موعد عمل، فحدد العنوان النهائي داخل المدينة لا اسم المحافظة فقط، واذكر أي توقف مخطط له قبل طلب السعر. الرحلة من الإسكندرية إلى وسط القاهرة ليست هي رحلة مطار القاهرة، كما أن عنوانًا في الجيزة قد يغيّر المسار. لذلك يعتمد العرض على نقطة الانطلاق والوصول الفعليتين، لا على اسم عام للوجهة.",
      ],
      faqs: [
        {
          "question": "ما تركيبات السعة المتاحة في بريميوم؟",
          "answer": "حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى."
        },
        {
          "question": "هل بريميوم أكبر من السيدان؟",
          "answer": "تتيح تركيبات أوسع للركاب والحقائب مقارنة بالسيدان، لكن يجب الالتزام بحدود السعة المنشورة للفئة."
        },
        {
          "question": "هل يوجد سعر بريميوم لمطار برج العرب والقاهرة؟",
          "answer": "تظهر الأسعار المعتمدة للمسارات المدرجة في نموذج الحجز. الوجهات والفئات غير المدرجة تحتاج إلى عرض سعر قبل التأكيد."
        },
        {
          "question": "هل أضمن موديل سيارة بعينه عند اختيار بريميوم؟",
          "answer": "لا، الاختيار يكون لفئة بريميوم، ويحدد التخصيص الفعلي وفق التوافر ما لم يتم الاتفاق صراحة على موديل محدد."
        }
      ],
    },
  },
  'mini-van': {
    key: 'mini_van',
    slug: 'mini-van',
    path: '/services/mini-van',
    nameAr: 'ميني فان',
    nameEn: 'Mini Van',
    seoTitle: "ميني فان خاصة من الإسكندرية للمطارات والعائلات | الوكيل",
    metaDescription: "ميني فان خاصة للعائلات والحقائب الأكبر في رحلات مطار برج العرب والقاهرة وسفنكس والعلمين. راجع سعة الركاب والأمتعة واطلب عرض سعر للمسار قبل التأكيد.",
    ogTitle: "ميني فان خاصة من الإسكندرية للمطارات والرحلات العائلية | الوكيل",
    ogDescription: "مساحة عملية للمجموعة والحقائب في رحلات المطارات والانتقالات الخاصة، مع مراجعة السعة والتوافر وعرض السعر قبل التأكيد.",
    ogImagePath: '/og/mini-van.jpg',
    ogImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "ميني فان فئة مستقلة عندما تكون مساحة الأمتعة هي العامل الحاسم في اختيار السيارة. السعة المعتمدة تسمح حتى أربعة ركاب وخمس حقائب كحد أقصى. لذلك لا يكفي أن تعرف عدد المقاعد؛ يجب أن تدخل عدد الحقائب وأحجامها حتى يتأكد توافق الحمولة مع الفئة.",
        "قد تكون ميني فان أنسب لعائلة صغيرة معها حقائب إقامة، أو لمجموعة تريد الانتقال معًا بدل توزيع الأمتعة على سيارة أصغر. اذكر الحقائب كبيرة الحجم وعربات الأطفال أو أي قطعة غير معتادة. إذا كانت تركيبة الركاب والحقائب لا تطابق الحدود المعتمدة، تتم مراجعة فئة بديلة قبل تأكيد الطلب.",
        "يمكن طلب ميني فان لانتقالات المطارات والرحلات الخاصة من الإسكندرية، بما فيها مطار برج العرب ومطار القاهرة ومطار سفنكس ومطار العلمين DBB، لكن السعر لا يُفترض أنه سعر السيدان أو بريميوم. هذه الفئة تحتاج إلى عرض سعر بعد مراجعة نقطة التحرك والوجهة والموعد والحمولة والتوافر.",
        "في رحلة الاستقبال من المطار، أرسل رقم الرحلة وموعد الوصول والعنوان النهائي، وحدد عدد الحقائب الفعلي. وفي رحلة التوصيل للمغادرة، اكتب عنوان الاستلام ووقت التحرك المطلوب. إذا كانت الوجهة قرية أو منتجعًا في الساحل الشمالي، أضف اسم القرية والبوابة والمرحلة؛ لأن اسم المنطقة وحده لا يحدد المسار.",
        "ميني فان تختلف عن ميني فان فخمة في طبيعة الفئة ومستوى الضيافة، رغم تشابه حدود السعة الأساسية. إذا كان اهتمامك الأساسي مساحة إضافية للحقائب والمجموعة، فابدأ بميني فان. وإذا كان استقبال الضيوف ومستوى المقصورة جزءًا من متطلبات الرحلة، فراجع صفحة ميني فان فخمة.",
        "السعر يُراجع لكل رحلة على حدة، ويُرسل عرض واضح قبل تأكيد الحجز. لا تعتبر إرسال الطلب تأكيدًا تلقائيًا للسيارة؛ تتم مراجعة التوافر والسعة والمسار ثم الاتفاق على تفاصيل التنفيذ. كما أن الحجز يكون للفئة، وليس ضمانًا لموديل سيارة بعينه.",
        "تستوعب ميني فان حتى أربعة ركاب وخمس حقائب وفق السعة المعتمدة. إذا كانت مجموعتك أكبر من ذلك، راجع فئة فان أو اطلب ترتيبًا خاصًا قبل تأكيد الطلب.",
        "في رحلات الساحل الشمالي، اكتب اسم القرية أو المنتجع والبوابة والمرحلة، ولا تكتفِ بعبارة «الساحل». وفي استقبال المطار، حدد عنوان النزول بعد الهبوط، لأن المطار قد يكون نقطة بداية الرحلة وليس وجهتها النهائية. وضوح هذه البيانات يساعد على تقدير المسار والسعر بصورة أقرب إلى الرحلة الحقيقية.",
      ],
      faqs: [
        {
          "question": "ما سعة ميني فان؟",
          "answer": "حتى 4 ركاب و5 حقائب كحد أقصى."
        },
        {
          "question": "هل ميني فان لها سعر ثابت للمطار؟",
          "answer": "لا يظهر لها سعر ثابت في قائمة مسارات المطارات الحالية؛ تتم مراجعة تفاصيل الرحلة وإرسال عرض سعر قبل التأكيد."
        },
        {
          "question": "هل ميني فان هي نفسها ميني فان فخمة؟",
          "answer": "هما فئتان منفصلتان. ميني فان للمساحة والحمولة، وميني فان فخمة لفئة ضيافة أعلى، ولكل منهما صفحة وشروط حجز."
        },
        {
          "question": "ما البيانات المطلوبة لطلب ميني فان؟",
          "answer": "نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب وأحجام الأمتعة الكبيرة إن وجدت."
        }
      ],
    },
  },
  'mini-van-premium': {
    key: 'mini_van_premium',
    slug: 'mini-van-premium',
    path: '/services/mini-van-premium',
    nameAr: 'ميني فان فخمة',
    nameEn: 'Premium Mini Van',
    seoTitle: "ميني فان فخمة لاستقبال المطارات من الإسكندرية | الوكيل",
    metaDescription: "ميني فان فخمة لاستقبال الضيوف من مطار برج العرب أو القاهرة أو سفنكس، وللانتقالات الخاصة من الإسكندرية. راجع سعة المجموعة والحقائب واطلب عرض سعر.",
    ogTitle: "ميني فان فخمة لاستقبال ضيوف المطارات من الإسكندرية | الوكيل",
    ogDescription: "فئة ضيافة للمجموعات الصغيرة واستقبال الضيوف من المطارات، مع حدود سعة واضحة ومراجعة التوافر والسعر قبل التأكيد.",
    ogImagePath: '/og/mini-van-premium.jpg',
    ogImageAltAr: 'فئة ميني فان فخمة من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "ميني فان فخمة فئة ضيافة مستقلة لمن يريد مقصورة بمستوى أعلى عند استقبال ضيف أو ترتيب انتقال خاص للعائلة أو فريق عمل صغير. اختيارها لا يقوم على عدد المقاعد وحده؛ حدود السعة المعتمدة هي ثلاثة ركاب أو أقل مع خمس حقائب، أو خمسة ركاب مع حقيبة واحدة كحد أقصى. راجع هذه التركيبة قبل إرسال الطلب.",
        "إذا كنت ترتب استقبال ضيف من مطار برج العرب أو مطار القاهرة أو مطار العلمين DBB، فحدد المطار الصحيح ورقم الرحلة وموعد الوصول وشركة الطيران، ثم اكتب عنوان النزول النهائي. لا تفترض أن كلمة «القاهرة» تعني مطار القاهرة؛ مطار سفنكس مستقل، ومطار برج العرب أصبح يستخدم اسم مطار الإسكندرية الدولي رسميًا.",
        "هذه الفئة تختلف عن ميني فان العادية في طبيعة الضيافة والمقصورة، لا في أنها تسمح بحمولة مفتوحة أو عدد ركاب غير محدود. إذا كانت الأولوية نقل مجموعة مع أمتعة كثيرة، قارن حدود السعة أولًا. وإذا كانت الحمولة أكبر من الحد، اطلب مراجعة فئة فان بدل افتراض إمكانية تجاوز السعة.",
        "يمكن طلب الفئة لانتقالات المطارات ورحلات الأعمال واستقبال العائلات والضيوف، وفق التوافر. عند الاستقبال، أرسل بيانات الطيران والعنوان النهائي. وعند التوصيل للمغادرة، اكتب عنوان الاستلام والوقت الذي تريد التحرك فيه، وليس وقت إقلاع الطائرة فقط.",
        "لا يوجد سعر موحد لهذه الفئة على جميع المسارات. تتم مراجعة عنوان الانطلاق والوجهة والموعد والركاب والحقائب والتوافر، ثم يصلك عرض السعر قبل تأكيد الحجز. لا يُنقل سعر السيدان أو بريميوم إلى ميني فان فخمة، ولا يعني اختيار الفئة ضمان موديل بعينه؛ أي تخصيص خاص يجب الاتفاق عليه صراحة.",
        "بعد إرسال الطلب تراجع الشركة المسار والسعة والتوافر والسعر، ثم تتواصل معك لاعتماد التنفيذ. إرسال النموذج ليس تأكيدًا تلقائيًا للسيارة أو الموعد. احتفظ برسالة التأكيد التي توضح الفئة والسعر والموعد ونقطة الالتقاء، وأبلغ المكتب بأي تغيير في بيانات الرحلة.",
        "الفئة الأعلى تجهيزًا لا تعني سعة مفتوحة؛ حدود الركاب والحقائب تظل شرطًا أساسيًا قبل النظر إلى مستوى المقصورة. إذا كانت المجموعة أربعة ركاب، أو كانت الحمولة أكبر من التركيبات المعتمدة، فلا تعتمد على الانطباع البصري للصورة أو على اسم الفئة. اطلب مراجعة خيار آخر يناسب العدد والحقائب قبل الاتفاق.",
        "إذا كان الاستقبال لضيف مهم، فحدد ما يحتاجه الترتيب بدقة: اسم المطار، رقم الرحلة، موعد الوصول، عنوان النزول، عدد الضيوف، والحقائب. أما طلب موديل بعينه أو تجهيز خاص، فيجب ذكره قبل التأكيد وانتظار موافقة صريحة؛ عرض صورة مركبة في الصفحة يوضح الفئة ولا يشكل تعهدًا بتخصيصها.",
      ],
      faqs: [
        {
          "question": "ما سعة ميني فان فخمة؟",
          "answer": "3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى."
        },
        {
          "question": "ما الفرق بينها وبين ميني فان؟",
          "answer": "ميني فان فخمة فئة ضيافة مستقلة بمقصورة أعلى تجهيزًا، بينما ميني فان فئة عملية للمساحة والحمولة. لا تتجاوز أي منهما حدود السعة المعتمدة."
        },
        {
          "question": "هل تصلح لاستقبال ضيوف المطار؟",
          "answer": "يمكن طلبها لاستقبال ضيوف من المطارات المتاحة وفق التوافر. أرسل بيانات الرحلة والعنوان والحمولة لمراجعة السعر والترتيبات."
        },
        {
          "question": "هل يوجد سعر ثابت لميني فان فخمة؟",
          "answer": "يتم تقديم عرض سعر بعد مراجعة المسار والموعد والحمولة والتوافر، ويُوضح قبل تأكيد الحجز."
        }
      ],
    },
  },
  van: {
    key: 'van',
    slug: 'van',
    path: '/services/van',
    nameAr: 'فان',
    nameEn: 'Van',
    seoTitle: "فان خاصة للمجموعات من الإسكندرية إلى المطارات والمدن | الوكيل",
    metaDescription: "فان خاصة للمجموعات حتى 10 ركاب و10 حقائب في رحلات مطار برج العرب والقاهرة والعلمين والانتقالات بين المدن. أرسل المسار والموعد والحمولة لعرض السعر.",
    ogTitle: "فان خاصة للمجموعات ورحلات المطارات من الإسكندرية | الوكيل",
    ogDescription: "فئة فان للمجموعات حتى 10 ركاب و10 حقائب، مع مراجعة المسار والتوقفات والسعة وعرض السعر قبل اعتماد الرحلة.",
    ogImagePath: '/og/al-wakeel-home.jpg',
    ogImageAltAr: 'فئة فان للمجموعات من الوكيل لخدمات الليموزين',
    staticContent: {
      paragraphs: [
        "فئة فان مخصصة للمجموعات الأكبر التي تحتاج إلى الانتقال معًا في مركبة واحدة بدل توزيع الركاب على أكثر من سيارة، ضمن الحد المعتمد حتى عشرة ركاب وعشر حقائب. هذا الحد سقف للفئة وليس وعدًا بأن كل أنواع الحقائب أو الأحجام الكبيرة ستناسب تلقائيًا؛ اذكر الأمتعة غير المعتادة قبل اعتماد الرحلة.",
        "تكون الفان خيارًا عمليًا لمجموعات العمل والوفود والعائلات الكبيرة والانتقالات التي تتطلب جمع الركاب في نقطة واحدة. إذا كان عدد الركاب أقل لكن الحقائب كثيرة، لا تفترض أن الميني فان أو السيدان ستستوعبها؛ قارن السعة الفعلية للفئات وأرسل الحمولة كما هي حتى تتم مراجعة الخيار المناسب.",
        "يمكن طلب فان لرحلات المطارات من الإسكندرية، ومنها مطار برج العرب ومطار القاهرة ومطار سفنكس ومطار العلمين DBB، وكذلك للانتقالات الخاصة بين المدن والساحل الشمالي وفق التوافر. لا يوجد سعر واحد لكل الوجهات؛ فالعنوان والتوقفات والموعد وعدد الركاب والحقائب عوامل تدخل في عرض السعر.",
        "إذا كانت الرحلة استقبالًا من المطار، أرسل رقم الرحلة وموعد الوصول وشركة الطيران ومبنى الركاب عند وجوده، ثم حدد مكان نزول المجموعة. وإذا كانت الرحلة إلى المطار، اكتب نقطة الاستلام ووقت التحرك. وعند وجود أكثر من نقطة استلام أو نزول، رتبها بوضوح قبل إرسال الطلب.",
        "تحتاج الفان إلى عرض سعر بعد مراجعة المسار والحمولة والتوافر. لا تستخدم سعر السيدان أو بريميوم باعتباره سعرًا للفان، ولا تفترض أن السعر يشمل توقفات لم تُذكر في الطلب. يصلك العرض قبل التأكيد حتى تقرر على أساس تفاصيل الرحلة الكاملة.",
        "الحجز يكون لفئة فان بسعتها المعتمدة، بينما تتحدد المركبة الفعلية وفق التوافر ومتطلبات التنفيذ. إذا كان لديك شرط خاص بالموديل أو ترتيب المقاعد أو حجم الأمتعة، اذكره قبل إرسال الطلب حتى تتم مراجعة إمكانية توفيره والاتفاق عليه صراحة.",
        "الحد الأعلى المعلن للفان هو عشرة ركاب وعشر حقائب، لكنه ليس بديلًا عن مراجعة طبيعة المجموعة. إذا كانت الحقائب كبيرة جدًا أو توجد معدات عمل أو أدوات عرض، فقد تختلف المساحة المطلوبة عن عدد القطع. اذكر نوع الحمولة وأحجامها التقريبية، خصوصًا عند وجود مجموعة كاملة متجهة إلى مطار أو مؤتمر أو فعالية.",
        "عند ترتيب انتقال جماعي، اجمع بيانات الركاب ونقطة الالتقاء والوجهة في طلب واحد واضح، وحدد إن كان هناك أكثر من عنوان أو توقف. لا تفترض أن التوقفات أو تعدد نقاط التجمع داخلة في سعر أساسي لمجرد أن الوجهة النهائية واحدة؛ تُراجع تفاصيل المسار كاملة ويصدر العرض قبل التأكيد، حتى تكون تكلفة المجموعة مفهومة من البداية.",
      ],
      faqs: [
        {
          "question": "كم عدد الركاب والحقائب في فئة فان؟",
          "answer": "حتى 10 ركاب و10 حقائب وفق حدود الفئة. الأمتعة الكبيرة أو غير المعتادة تحتاج إلى توضيح مسبق."
        },
        {
          "question": "هل الفان مناسبة لاستقبال مجموعة من المطار؟",
          "answer": "يمكن طلبها لاستقبال المجموعات من المطارات المتاحة بعد مراجعة موعد الرحلة والعنوان والحمولة والتوافر."
        },
        {
          "question": "هل يوجد سعر ثابت للفان؟",
          "answer": "لا، يُحدد السعر بعد مراجعة المسار والموعد وعدد الركاب والحقائب والتوقفات، ثم يرسل قبل تأكيد الحجز."
        },
        {
          "question": "هل الفان هي نفسها ميني فان؟",
          "answer": "لا. الفان فئة مستقلة للمجموعات الأكبر حتى 10 ركاب و10 حقائب، بينما ميني فان لها حدود سعة مختلفة."
        }
      ],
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
