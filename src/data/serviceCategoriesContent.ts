import { ServiceCategoryKey } from '../types';
import type { ServiceCategorySlug } from './serviceCategoryTypes';
import { SERVICE_CATEGORY_REGISTRY } from './serviceCategoryRegistry';
import { SERVICE_CATEGORY_STATIC_COPY } from './serviceCategoryStaticCopy';

import sedanHero from '../assets/images/fleet_elantra_cn7.webp';
import sedanAltExterior from '../assets/images/fleet_toyota_corolla.webp';
import sedanFront from '../assets/images/details/elantra_front.webp';
import sedanInterior from '../assets/images/details/elantra_interior.webp';
import sedanSeating from '../assets/images/details/elantra_seating.webp';
import sedanFinish from '../assets/images/details/elantra_wheel.webp';

import premiumHero from '../assets/images/fleet_soueast_s07.webp';
import premiumAltExterior from '../assets/images/fleet_kia_sportage_2027.webp';
import premiumFront from '../assets/images/details/soueast_front.webp';
import premiumInterior from '../assets/images/details/soueast_interior.webp';
import premiumSeating from '../assets/images/details/soueast_seating.webp';
import premiumFinish from '../assets/images/details/soueast_wheel.webp';

import miniVanHero from '../assets/images/fleet_mitsubishi_xpander_2027.webp';
import miniVanFront from '../assets/images/details/xpander_front.webp';
import miniVanFamilySeating from '../assets/images/details/xpander_seating.webp';
import miniVanFinish from '../assets/images/details/xpander_wheel.webp';
import vanHero from '../assets/images/fleet_toyota_hiace_m55.webp';
import vanSeating from '../assets/images/details/hiace_seating.webp';

import carnivalHero from '../assets/images/fleet_kia_carnival_2027.webp';
import carnivalFront from '../assets/images/details/carnival_front.webp';
import carnivalInterior from '../assets/images/details/carnival_interior.webp';
import carnivalVipSeating from '../assets/images/details/carnival_seating.webp';
import carnivalFinish from '../assets/images/details/carnival_wheel.webp';
import { SERVICE_FAQ_ITEMS } from './serviceFaqs';

export interface CategoryVisualShot {
  id: string;
  titleAr?: string;
  captionAr?: string;
  altAr: string;
  imageUrl: string;
  aspect: '16:9' | '4:3';
  width: number;
  height: number;
}

export interface CategoryQaItem {
  questionAr: string;
  answerAr: string;
}

export interface CategoryCapacityRowAr {
  passengersAr: string;
  luggageAr: string;
}

/**
 * How one category's luggage capacity is shown to a customer: one clear line when the
 * category is a single passenger/luggage pair, otherwise one row per approved combination.
 * Every value mirrors the approved capacity matrix in bookingEngine.ts.
 */
export type CategoryCapacityDisplayAr =
  | { kind: 'single'; lineAr: string }
  | { kind: 'combinations'; rows: CategoryCapacityRowAr[] };

export interface ServiceCategoryMarketingSpec {
  slug: ServiceCategorySlug;
  categoryKey: ServiceCategoryKey;
  titleAr: string;
  titleEn: string;
  cardHeadlineAr: string;
  cardSummaryAr: string;
  heroEyebrowAr: string;
  heroTitleAr: string;
  heroSubtitleAr: string;
  heroImageUrl: string;
  heroImageAltAr: string;
  capacityDisplayAr: CategoryCapacityDisplayAr;
  capacityRuleSummaryAr: string;
  allocationModeLabelAr: string;
  pricingHeadlineAr: string;
  /** Short decision cue shown in the homepage category comparison table. */
  comparisonUseAr: string;
  supportsAirportFixedPricing: boolean;
  editorialIntro: {
    natureAr: string;
    audienceAr: string;
    tripTypesAr: string;
    customerValueAr: string;
  };
  decisionGuide: Array<{
    headingAr: string;
    bodyAr: string;
  }>;
  experienceBenefits: Array<{
    titleAr: string;
    detailAr: string;
  }>;
  galleryShots: CategoryVisualShot[];
  /** Long-form copy used by the no-JavaScript prerender and crawler-visible HTML. */
  staticSeoParagraphsAr: string[];
  geoFaqItems: CategoryQaItem[];
}

export const SERVICE_CATEGORY_ALLOCATION_NOTICE_AR = '';

export const SERVICE_CATEGORY_CARD_DISCLAIMER_AR = '';

export const SERVICE_CATEGORIES_CONTENT: Record<
  ServiceCategorySlug,
  ServiceCategoryMarketingSpec
> = {
  'sedan-comfort': {
    slug: 'sedan-comfort',
    categoryKey: SERVICE_CATEGORY_REGISTRY['sedan-comfort'].key,
    titleAr: SERVICE_CATEGORY_REGISTRY['sedan-comfort'].titleAr,
    titleEn: SERVICE_CATEGORY_REGISTRY['sedan-comfort'].titleEn,
    cardHeadlineAr: 'سيدان خاصة لرحلة فردية أو مجموعة صغيرة — من غير مقعد زائد ولا مساحة مهدرة',
    cardSummaryAr:
      'اختيار عملي للمسافر الفردي أو حتى 3 ركاب مع 3 حقائب. أدخل عنوانك والوجهة والحمولة لتعرف هل تناسبك السيدان، ثم راجع سعر المسار المعتمد قبل إرسال الطلب.',
    heroEyebrowAr: 'ليموزين سيدان للرحلات الفردية والصغيرة · Comfort Sedan',
    heroTitleAr: 'ليموزين سيدان خاصة من الإسكندرية للمطارات والانتقالات',
    heroSubtitleAr:
      'سيارة خاصة لك ولمرافقيك دون مشاركة مع ركاب آخرين، بسعة تصل إلى 3 ركاب و3 حقائب. أدخل نقطة الاستلام والوجهة والموعد، وراجع السعر المعتمد للمسار قبل إرسال الطلب.',
    heroImageUrl: sedanHero,
    heroImageAltAr: 'سيارة هيونداي إلنترا CN7 ضمن فئة السيدان للانتقالات الخاصة من الإسكندرية',
    capacityDisplayAr: { kind: 'single', lineAr: 'حتى 3 ركاب و3 حقائب' },
    capacityRuleSummaryAr: 'السعة المعتمدة حتى 3 ركاب و3 حقائب.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    comparisonUseAr: 'للمسافر الفردي أو المجموعة الصغيرة عندما تكون الحمولة محدودة.',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'السيدان اختيار مباشر عندما يكون عددكم محدودًا وحقائبكم ضمن السعة: سيارة خاصة لرحلتكم وحدكم، من غير مشاركة مع ركاب آخرين أو دفع مقابل مساحة أكبر لا تحتاجونها.',
      audienceAr:
        'تناسب المسافر الفردي أو شخصين أو ثلاثة مع ما يصل إلى 3 حقائب. وهي مناسبة لمن يريد انتقالًا خاصًا من عنوانه في الإسكندرية إلى المطار أو إلى وجهة أخرى متاحة.',
      tripTypesAr:
        'تناسب رحلات المطارات من الإسكندرية عندما تكون الحمولة ضمن سعة السيدان؛ مثل التوصيل إلى مطار برج العرب أو مطار القاهرة، وكذلك استقبال مطار برج العرب أو القاهرة بعد الوصول. طابق اسم المطار ورقم الرحلة مع التذكرة، فمطار الإسكندرية الدولي هو الاسم الرسمي المستخدم لمطار برج العرب، بينما القاهرة وسفنكس والعلمين مطارات مستقلة.',
      customerValueAr:
        'تعرف قبل الإرسال إن كانت الحمولة تدخل في حدود السيدان، وتراجع السعر المعتمد إن كان المسار مسعّرًا. وإذا لم يظهر سعر، تطلب عرضًا واضحًا بدل افتراض تكلفة غير مؤكدة.',
    },
    decisionGuide: [
      { headingAr: "متى تكون السيدان هي القرار الاقتصادي والمنطقي؟", bodyAr: "إذا كان عددكم من راكب إلى ثلاثة وحقائبكم لا تتجاوز ثلاث قطع، فالسيدان غالبًا تحقق الغرض من غير الانتقال إلى فئة أكبر لا تحتاجون مساحتها. يظهر هذا بوضوح في رحلة فردية إلى المطار أو انتقال عمل قصير بعد الوصول. لكن لا تختَرها لمجرد أن عدد المقاعد يكفي؛ احسب الحقائب الفعلية أيضًا." },
      { headingAr: "متى لا أنصحك باختيار السيدان؟", bodyAr: "إذا كان معكم أربعة ركاب، أو تجاوزت الحقائب ثلاثًا، فلا تحاول ضغط الحمولة داخل الفئة. اختلاف حجم الحقائب قد يجعل العدد وحده مضللًا، والحقائب كبيرة الحجم أو معدات العمل تحتاج إلى ذكرها قبل الطلب. الأفضل مراجعة فئة بريميوم أو ميني فان بحسب تركيبة الركاب والأمتعة." },
      { headingAr: "كيف تجهز طلب مطار واضحًا؟", bodyAr: "في رحلة التوصيل، اكتب عنوان الاستلام في الإسكندرية وموعد التحرك الذي تريده، وحدد مطار الوصول بدقة: برج العرب (مطار الإسكندرية الدولي) أو القاهرة أو غيرهما. وفي الاستقبال، أضف رقم الرحلة وموعد الوصول والعنوان النهائي. راجع السعر الظاهر للمسار قبل إرسال الطلب، ولا تعتبر إرسال الطلب تأكيدًا تلقائيًا." },
    ],
    experienceBenefits: [
      {
        titleAr: 'خصوصية الرحلة',
        detailAr: 'تنتقل أنت ومرافقوك في سيارة واحدة مخصصة لرحلتكم، دون مشاركة السيارة مع ركاب آخرين؛ وتُستخدم بيانات الرحلة لتنسيق التنفيذ لا للتدخل في خصوصيتكم.',
      },
      {
        titleAr: 'سعة واضحة قبل اختيار الفئة',
        detailAr: 'تتأكد من توافق عدد الركاب والحقائب مع حدود السيدان قبل إرسال الحجز.',
      },
      {
        titleAr: 'اعرف السعر قبل إرسال الطلب',
        detailAr: 'يعرض التطبيق سعر المسار المعتمد، أو يتيح طلب عرض سعر للمسارات غير المدرجة، دون دفع إلكتروني مقدمًا.',
      },
      {
        titleAr: 'اتفاق واضح قبل التحرك',
        detailAr: 'راجع موعد التحرك ونقطة الوصول وسياسة الانتظار وأي تكلفة مرتبطة بها. لا تعتبر الطلب مؤكدًا حتى تتلقى قبول الشركة وتفاصيل التنفيذ المتفق عليها.',
      },
    ],
    galleryShots: [
      {
        id: 'sedan-hero',
        titleAr: 'أناقة التصميم الخارجي',
        captionAr: 'حضور متزن وهادئ يلائم رحلات الأعمال واستقبالات المطارات.',
        altAr: 'سيارة هيونداي إلنترا CN7 من فئة السيدان للانتقالات الخاصة من الإسكندرية إلى المطارات والمدن',
        imageUrl: sedanHero,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'sedan-ext-alt',
        altAr: 'سيارة تويوتا كورولا ضمن خيارات السيدان للرحلات الخاصة وخدمة الليموزين من الإسكندرية',
        imageUrl: sedanAltExterior,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'sedan-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'خطوط عصرية وإضاءة متناسقة تعكس عناية مستمرة بمستوى الأسطول.',
        altAr: 'الواجهة الأمامية لسيارة هيونداي إلنترا CN7 ضمن أسطول السيدان للانتقالات الخاصة',
        imageUrl: sedanFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'مقاعد خلفية مريحة مهيأة للرحلات اليومية ومسافات السفر بين المحافظات.',
        altAr: 'المقاعد الخلفية في سيارة هيونداي إلنترا CN7 لرحلات الأفراد والعائلات الصغيرة',
        imageUrl: sedanSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'لقطة للمقصورة الداخلية في المركبة المعروضة؛ يحدد التخصيص الفعلي وفق التوافر.',
        altAr: 'المقصورة الداخلية لسيارة هيونداي إلنترا CN7 المستخدمة في خدمة النقل الخاص بسائق',
        imageUrl: sedanInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل عجلة سيارة هيونداي إلنترا CN7 ضمن صور أسطول الوكيل ليموزين',
        imageUrl: sedanFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['sedan-comfort'],
    geoFaqItems: SERVICE_FAQ_ITEMS['sedan-comfort'],
  },

  premium: {
    slug: 'premium',
    categoryKey: SERVICE_CATEGORY_REGISTRY['premium'].key,
    titleAr: SERVICE_CATEGORY_REGISTRY['premium'].titleAr,
    titleEn: SERVICE_CATEGORY_REGISTRY['premium'].titleEn,
    cardHeadlineAr: 'بريميوم: لما تكون مساحة السيدان غير كافية وتحتاج اختيارًا أوسع',
    cardSummaryAr:
      'مساحة أوسع من السيدان للركاب والحقائب معًا، ضمن تركيبات سعة محددة. راجع توافق الحمولة والسعر قبل إرسال الطلب.',
    heroEyebrowAr: 'ليموزين بريميوم للمساحة الأوسع · Premium',
    heroTitleAr: 'سيارة بريميوم خاصة من الإسكندرية للمطارات والرحلات بين المدن',
    heroSubtitleAr:
      'فئة بريميوم للرحلات الخاصة من الإسكندرية، بسعة تختلف وفق عدد الركاب والحقائب. أدخل الحمولة كما هي، وسيعرض الحجز الفئة المتوافقة ثم السعر المعتمد للمسار إن كان متاحًا.',
    heroImageUrl: premiumHero,
    heroImageAltAr: 'سيارة سوايست S07 ضمن فئة بريميوم للرحلات الخاصة من الإسكندرية',
    capacityDisplayAr: {
      kind: 'combinations',
      rows: [
        { passengersAr: '1–3 ركاب', luggageAr: 'حتى 4 حقائب' },
        { passengersAr: '4 ركاب', luggageAr: 'حتى 3 حقائب' },
        { passengersAr: '5 ركاب', luggageAr: 'حتى حقيبة واحدة' },
      ],
    },
    capacityRuleSummaryAr:
      'أي تركيبة خارج هذه الحدود تُحوَّل إلى الفئة الأوسع المناسبة، وما يتجاوز 10 ركاب أو 10 حقائب يُراجع لترتيب خاص.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر والتخصيص الذكي',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    comparisonUseAr: 'عندما تحتاج مساحة أوسع من السيدان ضمن تركيبات سعة محددة.',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'عندما تتجاوز احتياجاتك حدود السيدان، تمنحك بريميوم اختيارًا أوسع ضمن تركيبات سعة محددة. الفكرة ليست اختيار اسم أفخم فقط؛ بل اختيار فئة تستوعب الركاب والحقائب معًا دون تحميل الرحلة ما لا تحتاجه.',
      audienceAr:
        'تتاح وفق تركيبات محددة: حتى 3 ركاب مع حتى 4 حقائب، أو 4 ركاب مع حتى 3 حقائب، أو 5 ركاب مع حتى حقيبة واحدة. لا تفترض أن كل تركيبة متاحة في كل سيارة؛ راجع الخيار الذي يظهر في نموذج الحجز.',
      tripTypesAr:
        'اختر بريميوم إذا كنت تحتاج مساحة أوسع في رحلة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة، أو في استقبال مطار القاهرة والتوصيل إلى الإسكندرية. وتناسب كذلك الانتقالات إلى مطار العلمين الدولي (DBB) وسفنكس والرحلات الخاصة بين المدن، وفق السعة والتوافر والمسار المعتمد.',
      customerValueAr:
        'بدل التخمين في المساحة، تقارن بين عدد الركاب والحقائب وحدود الفئة قبل الحجز، ثم تراجع سعر المسار المعتمد أو تطلب عرضًا إذا لم يكن مدرجًا.',
    },
    decisionGuide: [
      { headingAr: "المساحة الإضافية لها قواعد وليست رقم مقاعد فقط", bodyAr: "بريميوم لا تعني أن كل تركيبة ركاب وحقائب مقبولة. الحدود المعتمدة هي حتى ثلاثة ركاب مع حتى أربع حقائب، أو أربعة ركاب مع حتى ثلاث حقائب، أو خمسة ركاب مع حتى حقيبة واحدة. مثلًا، أربعة ركاب وأربع حقائب ليست ضمن التركيبات المنشورة؛ راجع ميني فان بدل افتراض أن المقاعد وحدها تحسم الاختيار." },
      { headingAr: "متى تختار بريميوم بدل ميني فان؟", bodyAr: "إذا كانت مجموعتك صغيرة وتحتاج مساحة أوسع من السيدان مع بقاء الحمولة داخل تركيبات بريميوم، فهذه الفئة هي نقطة المقارنة الأولى. أما إذا كانت الحقائب هي العنصر الأكبر في المعادلة، فميني فان قد تكون أقرب لاحتياجك. قارن عدد الركاب والحقائب معًا، ولا تختَر الاسم قبل التأكد من أهلية الحمولة." },
      { headingAr: "قبل حجز مطار القاهرة أو برج العرب", bodyAr: "حدد هل طلبك توصيل من الإسكندرية أم استقبال من المطار؛ فبيانات كل اتجاه مختلفة. في الاستقبال، اذكر شركة الطيران ورقم الرحلة وموعد الوصول ومبنى الركاب إن كان معلومًا، ثم اكتب عنوان النزول. يعرض النظام السعر للمسارات المسعّرة، أما غير المدرج فيحتاج إلى عرض سعر قبل اعتماد الرحلة." },
    ],
    experienceBenefits: [
      {
        titleAr: 'مساحة تناسب الركاب والحقائب',
        detailAr: 'تستوعب حتى 3 ركاب مع حتى 4 حقائب، أو 4 ركاب مع حتى 3 حقائب، أو 5 ركاب مع حتى حقيبة واحدة، وفق حدود الفئة.',
      },
      {
        titleAr: 'اختيار مناسب للمجموعات الصغيرة',
        detailAr: 'تقلل احتمالات اكتشاف ضيق المساحة بعد الاتفاق؛ لأن الاختيار يبدأ من عدد الركاب والحقائب الفعليين لا من عدد المقاعد وحده.',
      },
      {
        titleAr: 'رحلات خاصة بين المدن',
        detailAr: 'اخترها للانتقالات الخاصة بين الإسكندرية والقاهرة والمطارات والوجهات المتاحة.',
      },
      {
        titleAr: 'رتّب تفاصيل الاستقبال مسبقًا',
        detailAr: 'أدخل بيانات الوصول والموعد عند تقديم الطلب حتى تتم مراجعة تفاصيل التنفيذ معك.',
      },
    ],
    galleryShots: [
      {
        id: 'premium-hero',
        titleAr: 'أناقة التصميم الخارجي',
        captionAr: 'حضور تنفيذي راقٍ يعبر عن مستوى فئة بريميوم أمام صالات السفر.',
        altAr: 'سيارة سوايست S07 ضمن فئة بريميوم للانتقالات الخاصة من الإسكندرية إلى المطارات والمدن',
        imageUrl: premiumHero,
        aspect: '16:9',
        width: 960,
        height: 540,
      },
      {
        id: 'premium-ext-alt',
        altAr: 'سيارة كيا سبورتاج ضمن خيارات فئة بريميوم للرحلات الخاصة والنقل بسائق',
        imageUrl: premiumAltExterior,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'premium-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'ملامح خارجية مميزة وإضاءة دقيقة تمنح حضورًا واثقًا على الطريق.',
        altAr: 'الواجهة الأمامية لسيارة سوايست S07 ضمن أسطول سيارات بريميوم للانتقالات الخاصة',
        imageUrl: premiumFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'صورة للمقاعد والمقصورة في المركبة المعروضة؛ وقد تختلف السيارة الفعلية وفق التوافر والاتفاق.',
        altAr: 'مقاعد الركاب في سيارة سوايست S07 ضمن فئة بريميوم للرحلات الخاصة بين المحافظات',
        imageUrl: premiumSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'تفاصيل المقصورة كما تظهر في الصورة المرجعية، وليست مواصفات مضمونة لكل سيارة ضمن الفئة.',
        altAr: 'المقصورة الداخلية لسيارة سوايست S07 المستخدمة في خدمة الليموزين بريميوم',
        imageUrl: premiumInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل عجلة سيارة سوايست S07 ضمن صور أسطول فئة بريميوم',
        imageUrl: premiumFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['premium'],
    geoFaqItems: SERVICE_FAQ_ITEMS['premium'],
  },

  'mini-van': {
    slug: 'mini-van',
    categoryKey: SERVICE_CATEGORY_REGISTRY['mini-van'].key,
    titleAr: SERVICE_CATEGORY_REGISTRY['mini-van'].titleAr,
    titleEn: SERVICE_CATEGORY_REGISTRY['mini-van'].titleEn,
    cardHeadlineAr: 'ميني فان للمجموعة التي تحتاج مساحة أمتعة أكبر ضمن سعة محددة',
    cardSummaryAr:
      'فئة ميني فان للمجموعات الصغيرة التي تحتاج مساحة أمتعة أكبر ضمن سعة محددة. السعر بعد مراجعة تفاصيل الرحلة.',
    heroEyebrowAr: 'ليموزين ميني فان للعائلات · Mini Van',
    heroTitleAr: 'ميني فان خاصة من الإسكندرية للعائلات ورحلات المطارات',
    heroSubtitleAr:
      'فئة ميني فان مستقلة للرحلات التي تحتاج مساحة أمتعة أكبر، بسعة تصل إلى 4 ركاب و5 حقائب. أرسل تفاصيل الرحلة لمراجعة السعر.',
    heroImageUrl: miniVanHero,
    heroImageAltAr: 'سيارة ميتسوبيشي إكسباندر ضمن فئة ميني فان للانتقالات العائلية والخاصة',
    capacityDisplayAr: {
      kind: 'combinations',
      rows: [
        { passengersAr: '3 ركاب أو أقل', luggageAr: 'حتى 5 حقائب' },
        { passengersAr: '4 ركاب', luggageAr: 'حتى 5 حقائب' },
      ],
    },
    capacityRuleSummaryAr:
      'أي تركيبة خارج هذه الحدود تُحوَّل إلى الفئة الأوسع المناسبة، وما يتجاوز 10 ركاب أو 10 حقائب يُراجع لترتيب خاص.',
    allocationModeLabelAr: 'فئة مستقلة وفق السعة المعتمدة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    comparisonUseAr: 'للعائلات والرحلات التي تكون فيها مساحة الأمتعة عاملًا أساسيًا.',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'تُختار ميني فان عندما تكون المساحة المخصصة للأمتعة عاملًا حاسمًا، وتريد جمع الركاب والحقائب في مركبة واحدة ضمن التركيبات المسموح بها.',
      audienceAr:
        'تناسب حتى 4 ركاب مع 5 حقائب كحد أقصى، وفق السعة المتاحة.',
      tripTypesAr:
        'يمكن طلب ميني فان لرحلات المطارات عندما تحتاج مساحة أكبر للحقائب؛ مثل توصيل مطار العلمين الدولي DBB أو استقبال مطار برج العرب، وكذلك الانتقالات الخاصة بين الإسكندرية والمدن والوجهات المتاحة. يُراجع السعر بعد معرفة المسار والموعد والحمولة.',
      customerValueAr:
        'تظهر ملاءمة الفئة وفق عدد الركاب والحقائب معًا، ويُراجع السعر حسب المسار والموعد قبل تأكيد الطلب.',
    },
    decisionGuide: [
      { headingAr: "ميني فان عندما تتقدم الأمتعة على عدد الركاب", bodyAr: "تستوعب الفئة حتى أربعة ركاب وخمس حقائب كحد أقصى؛ لذلك تظل خيارًا متاحًا حتى عندما تكون الحمولة أقل من الحد الأقصى. يراجع النظام العددين معًا قبل إظهار الاختيارات المناسبة." },
      { headingAr: "الفرق بينها وبين Van ليس مجرد اسم", bodyAr: "ميني فان فئة للمجموعات الصغيرة وفق تركيبات السعة المحددة، أما Van فتخدم مجموعة أكبر حتى عشرة ركاب وعشر حقائب. إذا كان عددكم ستة مثلًا، فلا تفترض أن ميني فان تتسع لكم؛ راجع فئة Van أو اطلب مراجعة ترتيب المجموعة. وفي المقابل، لا تحتاج إلى Van لمجرد وجود خمس حقائب مع ثلاثة ركاب." },
      { headingAr: "ما الذي يجب ذكره قبل عرض السعر؟", bodyAr: "أرسل نقطة التحرك والوجهة والموعد وعدد الركاب والحقائب، واذكر أي حقيبة غير معتادة في الحجم أو عربة أطفال أو معدات. هذه التفاصيل تساعد على تقييم الحمولة بدل الاكتفاء برقم إجمالي. السعر في هذه الفئة يُراجع وفق الرحلة الفعلية، لذلك لا تنقل إليها سعر السيدان أو بريميوم." },
    ],
    experienceBenefits: [
      {
        titleAr: 'مساحة تناسب الأسرة والحقائب',
        detailAr: 'تُراجع الحمولة الفعلية قبل اعتماد الفئة؛ فعدد المقاعد لا يكفي وحده للحكم على المساحة المتاحة للأمتعة.',
      },
      {
        titleAr: 'سعة محددة بوضوح',
        detailAr: 'حتى 4 ركاب و5 حقائب كحد أقصى.',
      },
      {
        titleAr: 'اختيار مبني على الحمولة',
        detailAr: 'يراجع النظام عدد الركاب والحقائب معًا قبل إتاحة الفئة.',
      },
      {
        titleAr: 'تسعير حسب تفاصيل الرحلة',
        detailAr: 'يظهر السعر بعد مراجعة المسار والموعد وتفاصيل الحمولة.',
      },
    ],
    galleryShots: [
      {
        id: 'xpander-hero',
        titleAr: 'التصميم الخارجي',
        altAr: 'سيارة ميتسوبيشي إكسباندر ضمن فئة الميني فان للرحلات العائلية وانتقالات المطارات من الإسكندرية',
        imageUrl: miniVanHero,
        aspect: '16:9',
        width: 1000,
        height: 562,
      },
      {
        id: 'xpander-front',
        titleAr: 'تفاصيل التصميم',
        altAr: 'الواجهة الأمامية لسيارة ميتسوبيشي إكسباندر ضمن أسطول النقل الخاص بفئة ميني فان',
        imageUrl: miniVanFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'xpander-seating',
        titleAr: 'المقاعد والمساحة الداخلية',
        altAr: 'مقاعد الركاب في سيارة ميتسوبيشي إكسباندر للانتقالات العائلية ورحلات المطارات',
        imageUrl: miniVanFamilySeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'xpander-finish',
        titleAr: 'تفاصيل المركبة',
        altAr: 'تفاصيل عجلة سيارة ميتسوبيشي إكسباندر ضمن صور فئة الميني فان',
        imageUrl: miniVanFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['mini-van'],
    geoFaqItems: SERVICE_FAQ_ITEMS['mini-van'],
  },

  van: {
    slug: 'van',
    categoryKey: SERVICE_CATEGORY_REGISTRY['van'].key,
    titleAr: SERVICE_CATEGORY_REGISTRY['van'].titleAr,
    titleEn: SERVICE_CATEGORY_REGISTRY['van'].titleEn,
    cardHeadlineAr: 'فان للمجموعات الكبيرة التي يصعب جمعها في فئات أصغر',
    cardSummaryAr:
      'فئة Van للمجموعات حتى 10 ركاب و10 حقائب. أرسل تفاصيل الرحلة لمراجعة السعر.',
    heroEyebrowAr: 'نقل جماعي خاص · Van',
    heroTitleAr: 'فان خاصة من الإسكندرية للمجموعات ورحلات المطارات',
    heroSubtitleAr:
      'فئة فان للمجموعات حتى 10 ركاب و10 حقائب. أرسل عدد المجموعة والحقائب ونقطة التحرك والوجهة والموعد، لتحصل على عرض سعر مبني على الرحلة الفعلية.',
    heroImageUrl: vanHero,
    heroImageAltAr: 'سيارة تويوتا هايس ضمن فئة الفان للنقل الجماعي الخاص والرحلات بين المحافظات',
    capacityDisplayAr: { kind: 'single', lineAr: 'حتى 10 ركاب و10 حقائب' },
    capacityRuleSummaryAr:
      'السعة القصوى المعتمدة تصل إلى 10 ركاب و10 حقائب، وأي حمولة تتجاوز ذلك تحتاج إلى ترتيب خاص.',
    allocationModeLabelAr: 'تخصيص وفق سعة المجموعات الكبيرة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    comparisonUseAr: 'للمجموعات الأكبر عندما تسمح سعة المركبة وخط السير.',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'الفان مخصصة للمجموعة التي تحتاج الانتقال معًا بدل توزيع الأفراد على أكثر من سيارة، بشرط أن تتوافق أعداد الركاب والحقائب مع الحد المعتمد.',
      audienceAr:
        'تناسب المجموعات حتى 10 ركاب و10 حقائب، وفق الحد الأقصى المعتمد للفئة.',
      tripTypesAr:
        'يمكن طلب فئة Van للمجموعات الكبيرة في انتقالات المطارات، ومنها مطار العلمين الدولي DBB ومطار برج العرب ومطار القاهرة، وكذلك الرحلات الخاصة بين الإسكندرية والمدن والساحل الشمالي. يتحدد عرض السعر بعد مراجعة خط السير والموعد وعدد الركاب والحقائب.',
      customerValueAr:
        'تحتاج هذه الفئة إلى عرض سعر بعد مراجعة خط السير والموعد والحمولة، ويُوضح السعر قبل تأكيد الطلب حتى تتخذ المجموعة قرارها على أساس معلوم.',
    },
    decisionGuide: [
      { headingAr: "متى تكون Van أفضل من توزيع المجموعة؟", bodyAr: "إذا كانت المجموعة كبيرة وتريد دراسة انتقالها في مركبة واحدة، ففئة Van تتيح سعة تصل إلى عشرة ركاب وعشر حقائب. هذا قد يسهّل تنسيق نقطة التحرك والوصول بدل إدارة أكثر من سيارة، بشرط أن تتوافق الحمولة الفعلية مع الحد المعتمد وأن يكون خط السير قابلًا للتنفيذ." },
      { headingAr: "لا تجمع الأرقام القصوى دون مراجعة طبيعة الأمتعة", bodyAr: "حد الفئة يصل إلى عشرة ركاب وعشر حقائب، لكنه لا يعني أن كل حقيبة مهما كان حجمها تدخل في المساحة المتاحة. اذكر الحقائب الكبيرة أو المعدات أو عربات الأطفال، وأرسل العدد الحقيقي لا التقديري. وإذا تجاوزت المجموعة أحد الحدين، فلا تعتبر الحجز مقبولًا تلقائيًا؛ يحتاج الأمر إلى ترتيب منفصل ومراجعة مسبقة." },
      { headingAr: "عرض السعر للمجموعة يعتمد على خط السير", bodyAr: "أرسل نقطة الانطلاق والوجهة والتاريخ والموعد والعدد الدقيق للركاب والحقائب. وإذا كان للمجموعة أكثر من نقطة تجمع أو توقف، وضّح ذلك قبل التسعير؛ لأن المسار ليس مجرد اسم مدينة الوصول. تحصل على عرض مبني على تفاصيل الرحلة، ويُوضح قبل اعتماد الحجز." },
    ],
    experienceBenefits: [
      {
        titleAr: 'فئة مستقلة للمجموعات',
        detailAr: 'تمثل فئة Van المستقلة للمجموعات الكبيرة، ولا تختلط بفئة Mini Van.',
      },
      {
        titleAr: 'سعة تصل إلى 10 ركاب',
        detailAr: 'تستوعب حتى 10 ركاب و10 حقائب وفق حدود الفئة.',
      },
      {
        titleAr: 'مساحة مخصصة للأمتعة',
        detailAr: 'تُراجع أعداد الحقائب مع عدد الركاب لضمان ملاءمة الحمولة.',
      },
      {
        titleAr: 'عرض سعر قبل التأكيد',
        detailAr: 'يُحدد السعر وفق خط السير وتوقيت الرحلة وتفاصيل المجموعة.',
      },
    ],
    galleryShots: [
      {
        id: 'hiace-hero',
        titleAr: 'مساحة Van للمجموعات',
        altAr: 'سيارة تويوتا هايس ضمن فئة الفان للانتقالات الجماعية من الإسكندرية إلى المطارات والوجهات السياحية',
        imageUrl: vanHero,
        aspect: '16:9',
        width: 1000,
        height: 562,
      },
      {
        id: 'hiace-seating',
        titleAr: 'المقصورة الداخلية',
        altAr: 'مقاعد الركاب داخل تويوتا هايس لخدمات النقل الجماعي الخاص والرحلات بين المحافظات',
        imageUrl: vanSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['van'],
    geoFaqItems: SERVICE_FAQ_ITEMS['van'],
  },

  'mini-van-premium': {
    slug: 'mini-van-premium',
    categoryKey: SERVICE_CATEGORY_REGISTRY['mini-van-premium'].key,
    titleAr: SERVICE_CATEGORY_REGISTRY['mini-van-premium'].titleAr,
    titleEn: SERVICE_CATEGORY_REGISTRY['mini-van-premium'].titleEn,
    cardHeadlineAr: 'ميني فان فخمة لاستقبال الضيوف والرحلات التي تتطلب مستوى ضيافة أعلى',
    cardSummaryAr:
      'لرحلة خاصة بمستوى ضيافة أعلى، ضمن سعة محددة. أرسل تفاصيل المسار والموعد لمراجعة السعر قبل التأكيد.',
    heroEyebrowAr: 'ليموزين ميني فان فخمة للضيافة الخاصة · Premium Mini Van',
    heroTitleAr: 'ميني فان فخمة من الإسكندرية لاستقبال ضيوف المطارات',
    heroSubtitleAr:
      'فئة ضيافة مستقلة للانتقالات الخاصة واستقبال الضيوف، بسعة تصل إلى 3 ركاب وبحد أقصى 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. أرسل تفاصيل المسار والموعد لمراجعة السعر والتوافر.',
    heroImageUrl: carnivalHero,
    heroImageAltAr: 'سيارة كيا كارنيفال 2027 ضمن فئة الميني فان الفخمة للضيافة والانتقالات الخاصة',
    capacityDisplayAr: {
      kind: 'combinations',
      rows: [
        { passengersAr: '3 ركاب أو أقل', luggageAr: 'حتى 5 حقائب' },
        { passengersAr: '5 ركاب', luggageAr: 'حتى حقيبة واحدة' },
      ],
    },
    capacityRuleSummaryAr:
      'أي تركيبة خارج هذه الحدود تُحوَّل إلى الفئة الأوسع المناسبة، وما يتجاوز 10 ركاب أو 10 حقائب يُراجع لترتيب خاص.',
    allocationModeLabelAr: 'فئة مستقلة وفق السعة المعتمدة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    comparisonUseAr: 'للاستقبال والضيافة الخاصة ضمن حدود الحمولة المعتمدة.',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'اختيار هذه الفئة يرتبط بطبيعة الاستقبال والانطباع الذي تريد تقديمه، لا بزيادة عدد المقاعد فقط. إنها مقصورة ضيافة مستقلة لمن يريد مستوى تجهيز أعلى مع الالتزام بحدود الحمولة المعلنة.',
      audienceAr:
        'تناسب استقبال ضيوف الشركات والعائلات الصغيرة والانتقالات التنفيذية التي تكون فيها جودة المقصورة جزءًا من التجربة، ضمن السعة المحددة للفئة.',
      tripTypesAr:
        'تناسب استقبال الضيوف من مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي DBB، وكذلك التوصيل من الإسكندرية إلى هذه المطارات والانتقالات الخاصة إلى القاهرة والساحل الشمالي. تُراجع تفاصيل كل مسار والحمولة والتوافر قبل تقديم السعر وتأكيد الحجز.',
      customerValueAr:
        'تعرف حدود الفئة قبل الطلب، وتختار مقصورة ضيافة مستقلة تتسع حتى 3 ركاب مع 5 حقائب كحد أقصى، أو 5 ركاب مع حقيبة واحدة كحد أقصى، مع مراجعة السعر وفق مسار الرحلة وتوقيتها.',
    },
    decisionGuide: [
      { headingAr: "ما الذي يميزها عن ميني فان العادية؟", bodyAr: "الفرق ليس في عدد المقاعد وحده؛ فتركيبات الحمولة المنشورة لهذه الفئة هي حتى ثلاثة ركاب مع خمس حقائب كحد أقصى، أو خمسة ركاب مع حقيبة واحدة كحد أقصى. ما تدفع مقابله هنا هو اختيار فئة ضيافة أعلى، لا وعد تلقائي بمراسم استقبال أو موديل محدد. إذا كانت الأولوية للمساحة العملية فقط، فقارن الميني فان العادية قبل اختيار فئة أعلى لا تحتاجها." },
      { headingAr: "لمن تكون مناسبة؟", bodyAr: "قد تناسب استقبال ضيف شركة أو أسرة تفضل مقصورة أوسع وتجهيزًا أعلى ضمن الحمولة المحددة. ويظل البروتوكول في التعامل قائمًا على احترام الخصوصية والهدوء ودقة نقطة الالتقاء، لا على المبالغة في الألقاب أو افتراض احتياجات الضيف. السيارة الفعلية تتحدد وفق التوافر وما يتم الاتفاق عليه صراحةً؛ والصورة لا تضمن تخصيص الموديل نفسه." },
      { headingAr: "بروتوكول استقبال الضيف يبدأ من المعلومات الصحيحة", bodyAr: "أرسل اسم المطار كما يظهر في التذكرة، ورقم الرحلة وموعد الوصول، وعدد الضيوف والحقائب والعنوان النهائي. وإذا كانت الجهة المضيفة تريد طريقة مخاطبة أو نقطة لقاء أو ترتيبًا خاصًا، فحدده مسبقًا ليُراجع ويُثبت كتابةً. لا تفترض أن الاستقبال داخل الصالة أو حمل لافتة أو مرافقة خاصة مشمول تلقائيًا؛ فهذه ترتيبات مستقلة لا تُعتمد إلا بعد تأكيدها." },
    ],
    experienceBenefits: [
      {
        titleAr: 'مقصورة ضيافة مستقلة',
        detailAr: 'تختار فئة مخصصة للضيافة الخاصة بدل الخلط بينها وبين ميني فان المجموعات.',
      },
      {
        titleAr: 'حدود سعة واضحة قبل الطلب',
        detailAr: 'تستوعب حتى 3 ركاب مع 5 حقائب كحد أقصى، أو 5 ركاب مع حقيبة واحدة كحد أقصى؛ راجع الأعداد قبل إرسال الطلب.',
      },
      {
        titleAr: 'تجهيزات تناسب استقبال الضيوف',
        detailAr: 'يمكن طلبها لاستقبال المطار أو انتقالات الأعمال والضيافة الخاصة، مع تحديد بيانات الرحلة مسبقًا ومراجعة التوافر قبل اعتماد الطلب.',
      },
      {
        titleAr: 'فئة مستقلة لمن يطلب مستوى أعلى',
        detailAr: 'تُراجع الشركة المسار والموعد والحمولة والتوافر ثم توضح السعر قبل التأكيد؛ فلا توجد تكلفة مفترضة لمجرد اختيار وصف «فخمة».',
      },
    ],
    galleryShots: [
      {
        id: 'vip-van-hero',
        titleAr: 'أناقة التصميم الخارجي',
        captionAr: 'مظهر أنيق لفئة مخصصة للضيافة الخاصة؛ الصورة للتعريف بمستوى الفئة ولا تعد ضمانًا لموديل محدد.',
        altAr: 'سيارة كيا كارنيفال 2027 ضمن فئة الميني فان الفخمة لاستقبال الضيوف والانتقالات الخاصة',
        imageUrl: carnivalHero,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'vip-van-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'لقطة توضح تصميم المقاعد والمقصورة في المركبة المعروضة، مع اختلاف السيارة المخصصة حسب التوافر والاتفاق.',
        altAr: 'مقاعد الركاب داخل كيا كارنيفال 2027 ضمن فئة الميني فان الفخمة للضيافة الخاصة',
        imageUrl: carnivalVipSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'ملامح راقية تعكس طابع الفخامة الهادئة في كل مشوار.',
        altAr: 'الواجهة الأمامية لسيارة كيا كارنيفال 2027 ضمن أسطول النقل الخاص الفخم',
        imageUrl: carnivalFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'تفاصيل المقصورة كما تظهر في الصورة المرجعية، ولا تُعد قائمة تجهيزات مضمونة لكل سيارة ضمن الفئة.',
        altAr: 'المقصورة الداخلية لسيارة كيا كارنيفال 2027 المخصصة لانتقالات الضيوف والرحلات الخاصة',
        imageUrl: carnivalInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل عجلة سيارة كيا كارنيفال 2027 ضمن صور فئة الميني فان الفخمة',
        imageUrl: carnivalFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['mini-van-premium'],
    geoFaqItems: SERVICE_FAQ_ITEMS['mini-van-premium'],
  },
};

export const ORDERED_SERVICE_CATEGORY_SPECS: ServiceCategoryMarketingSpec[] = [
  SERVICE_CATEGORIES_CONTENT['sedan-comfort'],
  SERVICE_CATEGORIES_CONTENT.premium,
  SERVICE_CATEGORIES_CONTENT['mini-van'],
  SERVICE_CATEGORIES_CONTENT['mini-van-premium'],
  SERVICE_CATEGORIES_CONTENT.van,
];
