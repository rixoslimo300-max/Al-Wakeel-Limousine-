import { AIRPORT_ROUTE_FARES } from '../../shared/pricing-fares.js';
import { OBJECTION_FAQ_ITEMS } from './objectionFaqs';

// One entry per destination landing page. Prices are never written here: the
// page reads the approved fares from shared/pricing-fares.js and shows the
// quote line for every category or route that has none.
export type DestinationPageSlug =
  | 'alexandria-borg-el-arab-airport'
  | 'alexandria-cairo-airport'
  | 'alexandria-sphinx-airport'
  | 'alexandria-north-coast-marina'
  | 'alexandria-cairo-city';

export interface DestinationPageEntry {
  slug: DestinationPageSlug;
  /** Route id in shared/pricing-fares.js, or null when the route has no approved fare. */
  routeId: string | null;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  /** 1200×630 preview card in the brand colours, one per destination. */
  ogImagePath: string;
  ogImageAltAr: string;
  h1: string;
  intro: string;
  sections: Array<{ heading: string; body: string }>;
  faqs: Array<{ question: string; answer: string }>;
  /** Other pages this one links to, so the section is never a dead end. */
  related: Array<{ href: string; label: string }>;
}

export const QUOTE_LINE_AR = 'عرض سعر بعد مراجعة تفاصيل الرحلة';

export const DESTINATION_PAGES: Record<DestinationPageSlug, DestinationPageEntry> = {
  'alexandria-borg-el-arab-airport': {
    slug: 'alexandria-borg-el-arab-airport',
    routeId: 'route-alex-borg',
    title: 'ليموزين الإسكندرية ↔ مطار برج العرب الدولي | الوكيل',
    description:
      'انتقال خاص بين الإسكندرية ومطار برج العرب الدولي في الاتجاهين، بفئات محددة السعة وسعر معتمد لكل فئة قبل إرسال الطلب.',
    ogTitle: 'ليموزين الإسكندرية ومطار برج العرب الدولي | الوكيل',
    ogDescription:
      'سيدان مريحة وبريميوم إلى مطار برج العرب الدولي في الاتجاهين. راجع سعر الفئة قبل إرسال الطلب.',
    ogImagePath: '/og/destination-alexandria-borg-el-arab-airport.jpg?v=20261220',
    ogImageAltAr: 'اليموزين خاص من الإسكندرية إلى مطار برج العرب الدولي — الوكيل لخدمات الليموزين',
    h1: 'ليموزين الإسكندرية ومطار برج العرب الدولي',
    intro:
      'قبل رحلة مطار برج العرب، أهم حاجة تعرف إن العربية هتستوعب الركاب والحقائب وإن تكلفة الانتقال واضحة. الوكيل توفر انتقالًا خاصًا بين الإسكندرية ومطار برج العرب الدولي في الاتجاهين؛ راجع سعر الفئة المناسبة وسعتها قبل إرسال طلبك.',
    sections: [
      {
        heading: 'الاتجاهان بنفس السعر',
        body:
          'السعر المعتمد للفئة واحد سواء كانت الرحلة من الإسكندرية إلى المطار أو من المطار إلى الإسكندرية. تحدد نقطة التحرك والوجهة وموعد الرحلة عند إرسال الطلب.',
      },
      {
        heading: 'الفئات المتاحة على هذا المسار',
        body:
          'الفئات التي لها سعر معتمد على هذا المسار تظهر بتكلفتها. أي فئة أخرى على نفس المسار تُعرض بـ«عرض سعر بعد مراجعة تفاصيل الرحلة»، ويُراجع الطلب قبل تأكيده.',
      },
      {
        heading: 'السعة قبل الحجز',
        body:
          'اختر الفئة حسب العدد الفعلي للركاب والحقائب معًا. لكل فئة سعة معلنة على صفحتها، ويُراجع النظام السعة قبل إتاحة الفئة.',
      },
      {
        heading: 'كيف تحجز',
        body:
          'اختر الفئة، أدخل نقطة التحرك والوجهة وموعد الرحلة وبيانات التواصل، ثم راجع التفاصيل وأرسل الطلب. يبدأ الطلب مراجعة الشركة، ويصبح الحجز مؤكدًا بعد قبول الطلب والاتفاق على تفاصيل التنفيذ.',
      },
    ],
    faqs: [
      {
        question: 'هل السعر ثابت في الاتجاهين؟',
        answer:
          'نعم، السعر المعتمد للفئة على هذا المسار واحد في الاتجاهين. الفئات التي ليس لها سعر معتمد تظهر كعرض سعر بعد المراجعة.',
      },
      {
        question: 'هل يمكنني اختيار فئة معينة من السيارات؟',
        answer:
          'تختار فئة الخدمة لا موديلًا بعينه. تحديد السيارة داخل الفئة يخضع للتوافر وقت التنفيذ.',
      },
      {
        question: 'متى يصبح الحجز مؤكدًا؟',
        answer:
          'إرسال الطلب يبدأ المراجعة ولا يثبت السيارة أو الموعد تلقائيًا. يصبح الحجز مؤكدًا بعد قبول الشركة للطلب والاتفاق على السعر وتفاصيل التنفيذ.',
      },
      ...OBJECTION_FAQ_ITEMS,
    ],
    related: [
      { href: '/services/sedan-comfort/', label: 'فئة سيدان مريحة' },
      { href: '/services/premium/', label: 'فئة بريميوم' },
      { href: '/el-alamein-airport/', label: 'مطار العلمين الدولي (DBB)' },
    ],
  },
  'alexandria-cairo-airport': {
    slug: 'alexandria-cairo-airport',
    routeId: 'route-alex-cairo',
    title: 'ليموزين الإسكندرية ↔ مطار القاهرة الدولي | الوكيل',
    description:
      'انتقال خاص بين الإسكندرية ومطار القاهرة الدولي في الاتجاهين، بفئات محددة السعة وسعر معتمد لكل فئة قبل إرسال الطلب.',
    ogTitle: 'ليموزين الإسكندرية ومطار القاهرة الدولي | الوكيل',
    ogDescription:
      'سيدان مريحة وبريميوم إلى مطار القاهرة الدولي في الاتجاهين. راجع سعر الفئة قبل إرسال الطلب.',
    ogImagePath: '/og/destination-alexandria-cairo-airport.jpg?v=20261220',
    ogImageAltAr: 'اليموزين خاص من الإسكندرية إلى مطار القاهرة الدولي — الوكيل لخدمات الليموزين',
    h1: 'ليموزين الإسكندرية ومطار القاهرة الدولي',
    intro:
      'لو وجهتك مطار القاهرة، فأنت محتاج ترتب انتقالك من الإسكندرية أو العودة إليها بتفاصيل واضحة. الوكيل توفر رحلة خاصة في الاتجاهين، مع أسعار معتمدة لفئات محددة. الصفحة دي تخص المطار فقط؛ أما أي عنوان داخل القاهرة المدينة فله تسعير مستقل.',
    sections: [
      {
        heading: 'المطار وليس المدينة',
        body:
          'السعر المعتمد هنا هو للانتقال بين الإسكندرية ومطار القاهرة الدولي. الانتقال إلى عنوان داخل القاهرة مدينة يُعرض كعرض سعر بعد مراجعة تفاصيل الرحلة، ولا يُفترض له سعر المطار.',
      },
      {
        heading: 'الفئات المتاحة على هذا المسار',
        body:
          'الفئات التي لها سعر معتمد تظهر بتكلفتها، وغيرها يُعرض كعرض سعر بعد المراجعة. راجع صفحة كل فئة لسعتها المعلنة قبل الاختيار.',
      },
      {
        heading: 'بيانات الرحلة',
        body:
          'أضف موعد الرحلة وعدد الركاب والحقائب، وعند الاستقبال من المطار أضف اسم شركة الطيران ورقم الرحلة إن كانت البيانات متاحة.',
      },
      {
        heading: 'كيف تحجز',
        body:
          'اختر الفئة وأدخل التفاصيل ثم راجعها وأرسل الطلب. يصبح الحجز مؤكدًا بعد قبول الشركة والاتفاق على السعر وتفاصيل التنفيذ.',
      },
    ],
    faqs: [
      {
        question: 'هل سعر مطار القاهرة هو نفسه سعر القاهرة مدينة؟',
        answer:
          'لا. السعر المعتمد خاص بمطار القاهرة الدولي. الانتقال إلى عنوان داخل القاهرة مدينة مسار مختلف ويُعرض كعرض سعر بعد المراجعة.',
      },
      {
        question: 'هل السعر واحد في الاتجاهين؟',
        answer: 'نعم للفئات التي لها سعر معتمد على مسار المطار، في الاتجاهين.',
      },
      {
        question: 'متى يصبح الحجز مؤكدًا؟',
        answer:
          'بعد قبول الشركة للطلب والاتفاق على السعر وتفاصيل التنفيذ، وليس بمجرد إرسال الطلب.',
      },
      ...OBJECTION_FAQ_ITEMS,
    ],
    related: [
      { href: '/destinations/alexandria-cairo-city/', label: 'الانتقال إلى القاهرة مدينة' },
      { href: '/services/sedan-comfort/', label: 'فئة سيدان مريحة' },
      { href: '/services/premium/', label: 'فئة بريميوم' },
    ],
  },
  'alexandria-sphinx-airport': {
    slug: 'alexandria-sphinx-airport',
    routeId: 'route-alex-sphinx',
    title: 'ليموزين الإسكندرية ↔ مطار سفنكس الدولي | الوكيل',
    description:
      'انتقال خاص بين الإسكندرية ومطار سفنكس الدولي في الاتجاهين، بفئات محددة السعة وسعر معتمد لكل فئة قبل إرسال الطلب.',
    ogTitle: 'ليموزين الإسكندرية ومطار سفنكس الدولي | الوكيل',
    ogDescription:
      'سيدان مريحة وبريميوم إلى مطار سفنكس الدولي في الاتجاهين. راجع سعر الفئة قبل إرسال الطلب.',
    ogImagePath: '/og/destination-alexandria-sphinx-airport.jpg?v=20261220',
    ogImageAltAr: 'اليموزين خاص من الإسكندرية إلى مطار سفنكس الدولي — الوكيل لخدمات الليموزين',
    h1: 'ليموزين الإسكندرية ومطار سفنكس الدولي',
    intro:
      'لو رحلتك من مطار سفنكس أو وصولك إليه، حدد نقطة التحرك والموعد وعدد الركاب والحقائب قبل اختيار الفئة. الوكيل توفر انتقالًا خاصًا بين الإسكندرية ومطار سفنكس في الاتجاهين، وتعرض السعر المعتمد للفئات المسعّرة قبل إرسال الطلب.',
    sections: [
      {
        heading: 'الفئات المتاحة على هذا المسار',
        body:
          'الفئات التي لها سعر معتمد على مسار سفنكس تظهر بتكلفتها، وأي فئة أخرى تُعرض كعرض سعر بعد المراجعة.',
      },
      {
        heading: 'السعة قبل الحجز',
        body:
          'راجع سعة الفئة على صفحتها قبل الاختيار. النظام يراجع السعة قبل إتاحة الفئة، وتحديد السيارة داخل الفئة يخضع للتوافر وقت التنفيذ.',
      },
      {
        heading: 'بيانات الرحلة',
        body:
          'أدخل نقطة التحرك والوجهة وموعد الرحلة وعدد الركاب والحقائب، وأضف بيانات الرحلة الجوية عند الاستقبال من المطار.',
      },
      {
        heading: 'كيف تحجز',
        body:
          'اختر الفئة، راجع التفاصيل، وأرسل الطلب. يبدأ الطلب مراجعة الشركة ويصبح الحجز مؤكدًا بعد قبول الطلب والاتفاق على تفاصيل التنفيذ.',
      },
    ],
    faqs: [
      {
        question: 'هل السعر ثابت في الاتجاهين؟',
        answer: 'نعم للفئات التي لها سعر معتمد على هذا المسار.',
      },
      {
        question: 'ماذا لو لم تظهر فئة بسعر؟',
        answer:
          'معناها أن هذه الفئة على هذا المسار تُعرض كعرض سعر بعد مراجعة تفاصيل الرحلة، ويُرسل لك السعر قبل التأكيد.',
      },
      {
        question: 'متى يصبح الحجز مؤكدًا؟',
        answer: 'بعد قبول الشركة للطلب والاتفاق على السعر وتفاصيل التنفيذ.',
      },
      ...OBJECTION_FAQ_ITEMS,
    ],
    related: [
      { href: '/services/sedan-comfort/', label: 'فئة سيدان مريحة' },
      { href: '/services/premium/', label: 'فئة بريميوم' },
      { href: '/company-policy/', label: 'سياسة الشركة وشروط الخدمة' },
    ],
  },
  'alexandria-north-coast-marina': {
    slug: 'alexandria-north-coast-marina',
    routeId: null,
    title: 'ليموزين من الإسكندرية إلى الساحل الشمالي ومارينا | الوكيل',
    description:
      'انتقال خاص من الإسكندرية إلى الساحل الشمالي ومارينا. المسار يُسعّر بعد مراجعة تفاصيل الرحلة، وليس له سعر معتمد مسبق.',
    ogTitle: 'ليموزين الإسكندرية والساحل الشمالي ومارينا | الوكيل',
    ogDescription:
      'رحلات خاصة من الإسكندرية إلى الساحل الشمالي ومارينا. أرسل تفاصيل الرحلة لمراجعة السعر قبل التأكيد.',
    ogImagePath: '/og/destination-alexandria-north-coast-marina.jpg?v=20261220',
    ogImageAltAr: 'اليموزين خاص من الإسكندرية إلى الساحل الشمالي ومارينا — الوكيل لخدمات الليموزين',
    h1: 'ليموزين الإسكندرية والساحل الشمالي ومارينا',
    intro:
      'الساحل الشمالي مش وجهة واحدة؛ مارينا وكل قرية أو منتجع لها عنوان ومسار مختلف. الوكيل توفر انتقالًا خاصًا من الإسكندرية وإليها، وتراجع السعر حسب وجهتك الدقيقة وموعدك وعدد الركاب والحقائب قبل تأكيد الحجز.',
    sections: [
      {
        heading: 'السعر يُحدد بعد المراجعة',
        body:
          'كل الفئات على هذا المسار تُعرض كعرض سعر بعد مراجعة تفاصيل الرحلة. لا يوجد سعر معتمد مسبق لهذا المسار، ولا يُفترض سعر مسار آخر باعتباره سعره.',
      },
      {
        heading: 'ما نحتاجه لمراجعة الطلب',
        body:
          'نقطة التحرك، والوجهة بالاسم (اسم المنتجع أو القرية أو العنوان)، والتاريخ والوقت، وعدد الركاب والحقائب. كلما كانت الوجهة أدق كان العرض أدق.',
      },
      {
        heading: 'اختيار الفئة',
        body:
          'اختر الفئة حسب العدد الفعلي للركاب والحقائب معًا. لكل فئة سعة معلنة على صفحتها، ويُراجع النظام السعة قبل إتاحة الفئة.',
      },
      {
        heading: 'كيف تحجز',
        body:
          'أرسل الطلب بتفاصيل الرحلة، ونراجعه ثم نوضح السعر قبل التأكيد. إرسال الطلب لا يثبت السيارة أو الموعد تلقائيًا.',
      },
    ],
    faqs: [
      {
        question: 'هل يوجد سعر ثابت للساحل الشمالي؟',
        answer:
          'لا. هذا المسار يُسعّر بعد مراجعة تفاصيل الرحلة، وكل الفئات عليه تُعرض كعرض سعر.',
      },
      {
        question: 'لماذا لا يظهر السعر مباشرة؟',
        answer:
          'لأن السعر يعتمد على تفاصيل الرحلة والوجهة المحددة، وليس على مسافة ثابتة. نراجع الطلب ثم نوضح السعر قبل التأكيد.',
      },
      {
        question: 'هل يمكن تحديد وجهة داخل الساحل؟',
        answer:
          'نعم، اكتب اسم المنتجع أو القرية أو العنوان بدقة، ولا تكتفِ بعبارة «الساحل الشمالي» إذا كانت لديك وجهة محددة.',
      },
      ...OBJECTION_FAQ_ITEMS,
    ],
    related: [
      { href: '/services/mini-van/', label: 'فئة ميني فان' },
      { href: '/services/van/', label: 'فئة فان' },
      { href: '/pricing-quotes/', label: 'كيف نراجع عرض السعر' },
    ],
  },
  'alexandria-cairo-city': {
    slug: 'alexandria-cairo-city',
    routeId: null,
    title: 'ليموزين بين الإسكندرية والقاهرة | الوكيل',
    description:
      'انتقال خاص بين الإسكندرية والقاهرة مدينة. المسار يُسعّر بعد مراجعة تفاصيل الرحلة؛ سعر مطار القاهرة لا يُطبق على المدينة.',
    ogTitle: 'انتقال خاص بين الإسكندرية والقاهرة | الوكيل',
    ogDescription:
      'رحلات خاصة بين الإسكندرية والقاهرة مدينة. أرسل تفاصيل الرحلة لمراجعة السعر قبل التأكيد.',
    ogImagePath: '/og/destination-alexandria-cairo-city.jpg?v=20261220',
    ogImageAltAr: 'اليموزين خاص من الإسكندرية إلى القاهرة — الوكيل لخدمات الليموزين',
    h1: 'انتقال خاص بين الإسكندرية والقاهرة',
    intro:
      'لو وجهتك فندق أو شركة أو منزل داخل القاهرة، فده انتقال إلى القاهرة المدينة وليس إلى المطار. الوكيل تراجع الرحلة الخاصة بين الإسكندرية والقاهرة حسب عنوان الوصول والموعد وعدد الركاب والحقائب، وتوضح عرض السعر قبل التأكيد.',
    sections: [
      {
        heading: 'فرق واضح عن مسار المطار',
        body:
          'السعر المعتمد عندنا هو للانتقال بين الإسكندرية ومطار القاهرة الدولي. الانتقال إلى عنوان داخل القاهرة مدينة مسار مختلف، ويُعرض كعرض سعر بعد المراجعة، ولا يُستخدم له سعر المطار.',
      },
      {
        heading: 'ما نحتاجه لمراجعة الطلب',
        body:
          'نقطة التحرك، والعنوان في القاهرة أو الإسكندرية، والتاريخ والوقت، وعدد الركاب والحقائب، وأي توقف إضافي إن وجد.',
      },
      {
        heading: 'اختيار الفئة',
        body:
          'اختر الفئة حسب العدد الفعلي للركاب والحقائب معًا. لكل فئة سعة معلنة على صفحتها، ويُراجع النظام السعة قبل إتاحة الفئة.',
      },
      {
        heading: 'كيف تحجز',
        body:
          'أرسل الطلب بالتفاصيل، نراجعه، ثم نوضح السعر قبل التأكيد. إرسال الطلب لا يثبت السيارة أو الموعد تلقائيًا.',
      },
    ],
    faqs: [
      {
        question: 'هل سعر مطار القاهرة ينطبق على المدينة؟',
        answer:
          'لا. سعر المطار معتمد لمسار المطار فقط. الانتقال إلى عنوان داخل القاهرة مدينة يُعرض كعرض سعر بعد المراجعة.',
      },
      {
        question: 'هل السعر واحد في الاتجاهين؟',
        answer:
          'يُراجع الطلب في الاتجاهين بنفس الطريقة، ويُرسل لك عرض السعر قبل التأكيد.',
      },
      {
        question: 'هل يمكن إضافة توقف في الطريق؟',
        answer:
          'اذكر التوقف في تفاصيل الطلب. إمكانية إضافته وتأثيرها على السعر تُراجع قبل التأكيد.',
      },
      ...OBJECTION_FAQ_ITEMS,
    ],
    related: [
      { href: '/destinations/alexandria-cairo-airport/', label: 'مطار القاهرة الدولي' },
      { href: '/services/sedan-comfort/', label: 'فئة سيدان مريحة' },
      { href: '/pricing-quotes/', label: 'كيف نراجع عرض السعر' },
    ],
  },
};

export const DESTINATION_PAGE_SLUGS = Object.keys(DESTINATION_PAGES) as DestinationPageSlug[];

export function isDestinationPageSlug(value: string): value is DestinationPageSlug {
  return Object.prototype.hasOwnProperty.call(DESTINATION_PAGES, value);
}

export function getDestinationPath(slug: DestinationPageSlug): `/destinations/${DestinationPageSlug}` {
  return `/destinations/${slug}`;
}

export function parseDestinationSlugFromLocation(pathname: string): DestinationPageSlug | null {
  const match = pathname.replace(/\/+$/, '').match(/^\/destinations\/([a-z0-9-]+)$/i);
  if (!match) return null;
  const slug = match[1].toLowerCase();
  return isDestinationPageSlug(slug) ? slug : null;
}

/** The approved fare for a category on this page's route, or null for a quote. */
export function approvedFareForRoute(routeId: string | null): { sedanPrice: number | null; suvPrice: number | null } | null {
  if (!routeId) return null;
  const fare = AIRPORT_ROUTE_FARES.find((candidate) => candidate.id === routeId);
  if (!fare) return null;
  return { sedanPrice: fare.sedanPrice ?? null, suvPrice: fare.suvPrice ?? null };
}

/** The destinations hub: one index for every landing page and category page. */
export const DESTINATIONS_HUB = {
  title: 'وجهات الليموزين من الإسكندرية | الوكيل',
  description:
    'دليل وجهات الليموزين من الإسكندرية: المطارات والساحل الشمالي والقاهرة، مع الأسعار المعتمدة لكل مسار والفئات المتاحة وروابط الحجز.',
  ogTitle: 'وجهات الليموزين من الإسكندرية | الوكيل',
  ogDescription:
    'كل مسارات الليموزين من الإسكندرية في صفحة واحدة: المطارات، الساحل الشمالي، والقاهرة، بأسعار معتمدة أو عرض سعر.',
  h1: 'وجهات الليموزين من الإسكندرية',
  intro:
    'اختر وجهتك لتعرف المسار والفئات المتاحة والسعر المعتمد إن وُجد. المسارات التي ليس لها سعر معتمد تُعرض كعرض سعر بعد مراجعة تفاصيل الرحلة.',
} as const;

export const DESTINATION_HUB_PATH = '/destinations';
