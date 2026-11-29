import { ServiceCategoryKey } from '../types';
import { ServiceCategorySlug } from './seoCatalog';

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
import miniVanGroupHero from '../assets/images/fleet_toyota_hiace_m55.webp';
import miniVanFront from '../assets/images/details/xpander_front.webp';
import miniVanFamilySeating from '../assets/images/details/xpander_seating.webp';
import miniVanGroupSeating from '../assets/images/details/hiace_seating.webp';
import miniVanFinish from '../assets/images/details/xpander_wheel.webp';

import carnivalHero from '../assets/images/fleet_kia_carnival_2027.webp';
import carnivalFront from '../assets/images/details/carnival_front.webp';
import carnivalInterior from '../assets/images/details/carnival_interior.webp';
import carnivalVipSeating from '../assets/images/details/carnival_seating.webp';
import carnivalFinish from '../assets/images/details/carnival_wheel.webp';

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
  capacitySummaryAr: string;
  luggageSummaryAr: string;
  capacityRuleSummaryAr: string;
  allocationModeLabelAr: string;
  pricingHeadlineAr: string;
  supportsAirportFixedPricing: boolean;
  editorialIntro: {
    natureAr: string;
    audienceAr: string;
    tripTypesAr: string;
    customerValueAr: string;
  };
  experienceBenefits: Array<{
    titleAr: string;
    detailAr: string;
  }>;
  galleryShots: CategoryVisualShot[];
  geoFaqItems: CategoryQaItem[];
}

export const SERVICE_CATEGORY_ALLOCATION_NOTICE_AR =
  'اختيارك يحدد فئة الخدمة، أما السيارة الفعلية فيتم تخصيصها بواسطة الشركة وفقًا لاحتياجات الرحلة والتوافر. الصور المعروضة توضيحية لطبيعة فئة الخدمة.';

export const SERVICE_CATEGORY_CARD_DISCLAIMER_AR =
  'الصور المعروضة توضيحية لطبيعة فئة الخدمة، ويتم تحديد السيارة الفعلية بواسطة الشركة وفقًا لتفاصيل الحجز والتوافر ومتطلبات الرحلة.';

export const SERVICE_CATEGORIES_CONTENT: Record<
  ServiceCategorySlug,
  ServiceCategoryMarketingSpec
> = {
  'sedan-comfort': {
    slug: 'sedan-comfort',
    categoryKey: 'sedan_comfort',
    titleAr: 'سيدان مريحة',
    titleEn: 'Comfort Sedan',
    cardHeadlineAr: 'ليموزين سيدان من الإسكندرية… مشوار خاص يناسب سفرك',
    cardSummaryAr:
      'لو مسافر بمفردك أو مع مرافقين، اختر سيارة خاصة حتى 3 أفراد و3 حقائب. راجع سعر المسار المعتمد إلى مطار برج العرب أو مطار القاهرة قبل إرسال الحجز.',
    heroEyebrowAr: 'ليموزين سيدان للرحلات الفردية والصغيرة · Comfort Sedan',
    heroTitleAr: 'مسافر للمطار؟ اختَر ليموزين سيدان يناسب عددكم وحقائبكم',
    heroSubtitleAr:
      'خدمة ليموزين سيدان خاصة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة، مناسبة من راكب واحد حتى 3 أفراد و3 حقائب. أدخل تفاصيل رحلتك لمراجعة السعر المعتمد قبل إرسال الحجز.',
    heroImageUrl: sedanHero,
    heroImageAltAr: 'سيارة فئة سيدان مريحة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: '1–3 أفراد',
    luggageSummaryAr: 'حتى 3 حقائب',
    capacityRuleSummaryAr: 'تُقبل تلقائيًا للرحلات حتى 3 أفراد و3 حقائب كحد أقصى.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'إذا كانت رحلتك فردية أو مع مرافقين، تمنحك فئة السيدان سيارة خاصة لكم وحدكم، دون مشاركة الرحلة مع ركاب آخرين، وبحدود سعة واضحة قبل الاختيار.',
      audienceAr:
        'تناسب المسافر الفردي أو حتى 3 أفراد مع 3 حقائب؛ لانتقال خاص من الإسكندرية إلى المطار أو إلى وجهتك داخل المدينة.',
      tripTypesAr:
        'يمكنك اختيارها لرحلات الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو مطار سفنكس، وللانتقالات الخاصة الأخرى التي يتيحها التطبيق.',
      customerValueAr:
        'تعرف مسبقًا إن كانت الفئة تناسب عددكم وحقائبكم، وتراجع سعر المسار المعتمد قبل إرسال الطلب. وإذا لم يكن المسار مسعّرًا، يمكنك طلب عرض سعر.',
    },
    experienceBenefits: [
      {
        titleAr: 'سيارة خاصة لكم وحدكم',
        detailAr: 'تنتقل أنت ومرافقوك في سيارة واحدة مخصصة لرحلتكم، دون مشاركة السيارة مع ركاب آخرين.',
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
        titleAr: 'تفاصيل انتظار معلنة قبل الرحلة',
        detailAr: 'راجع سياسة الانتظار المطبقة على نوع الرحلة قبل تأكيد تفاصيل الاستقبال أو الانطلاق.',
      },
    ],
    galleryShots: [
      {
        id: 'sedan-hero',
        titleAr: 'أناقة التصميم الخارجي',
        captionAr: 'حضور متزن وهادئ يلائم رحلات الأعمال واستقبالات المطارات.',
        altAr: 'سيارة فئة سيدان مريحة لخدمات الليموزين الخاصة',
        imageUrl: sedanHero,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'sedan-ext-alt',
        altAr: 'إطلالة خارجية لفئة سيدان مريحة من الوكيل',
        imageUrl: sedanAltExterior,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'sedan-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'خطوط عصرية وإضاءة متناسقة تعكس عناية مستمرة بمستوى الأسطول.',
        altAr: 'تفاصيل التصميم الخارجي لفئة سيدان مريحة',
        imageUrl: sedanFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'مقاعد خلفية مريحة مهيأة للرحلات اليومية ومسافات السفر بين المحافظات.',
        altAr: 'مقاعد الركاب الخلفية في فئة سيدان مريحة',
        imageUrl: sedanSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'مقصورة مرتبة وهادئة تخضع للتجهيز والنظافة قبل كل رحلة.',
        altAr: 'أجواء المقصورة الداخلية لفئة سيدان مريحة',
        imageUrl: sedanInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'sedan-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل المظهر الخارجي لفئة سيدان مريحة',
        imageUrl: sedanFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'كم راكبًا وحقيبة تستوعب فئة سيدان مريحة؟',
        answerAr:
          'تستوعب فئة السيدان حتى 3 أفراد و3 حقائب. اخترها عندما تناسب هذه السعة تفاصيل رحلتك.',
      },
      {
        questionAr: 'ما الفرق بين فئة سيدان مريحة وفئة بريميوم؟',
        answerAr:
          'فئة سيدان مريحة عملية ومناسبة حتى 3 أفراد و3 حقائب بسعر اقتصادي ثابت للمطارات، بينما تمنحك فئة بريميوم مقصورة أرحب وارتفاعًا أكبر ومساحة أوسع تخضع لمراجعة السعة حسب تفاصيل الركاب والحقائب.',
      },
      {
        questionAr: 'هل يتم تحديد موديل سيارة معين عند حجز فئة سيدان مريحة؟',
        answerAr:
          'يختار العميل فئة الخدمة (سيدان مريحة)، وتتولى شركة الوكيل لخدمات الليموزين تخصيص السيارة الفعلية من الفئة المناسبة وفق تفاصيل الرحلة والتوافر.',
      },
    ],
  },

  premium: {
    slug: 'premium',
    categoryKey: 'suv_premium',
    titleAr: 'بريميوم',
    titleEn: 'Premium',
    cardHeadlineAr: 'مساحة أوسع لركابك وحقائبك… من غير تخمين قبل الحجز',
    cardSummaryAr:
      'لفريق صغير أو عائلة تحتاج مساحة أكبر من السيدان؛ راجع تفاصيل الفئة وسعر المسار المعتمد أو أرسل تفاصيل الركاب والحقائب لمراجعة السعة.',
    heroEyebrowAr: 'ليموزين بريميوم للمساحة الأوسع · Premium',
    heroTitleAr: 'لما تحتاج مساحة أكبر… اختَر ليموزين بريميوم من الإسكندرية',
    heroSubtitleAr:
      'فئة بريميوم لرحلات الإسكندرية إلى المطارات والوجهات المتاحة بمساحة أوسع ومقصورة مريحة. أرسل تفاصيل رحلتك وعدد الركاب والحقائب لمراجعة السعة والسعر المعتمد.',
    heroImageUrl: premiumHero,
    heroImageAltAr: 'سيارة فئة بريميوم من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'مساحة أوسع — حسب مراجعة السعة',
    luggageSummaryAr: 'تُراجع حسب عدد الحقائب والركاب',
    capacityRuleSummaryAr:
      'تخضع مراجعة السعة والتخصيص الفعلي في فئة بريميوم لتفاصيل الركاب والحقائب معًا دون تحويل تلقائي مفروض.',
    allocationModeLabelAr: 'متاحة للاختيار مع مراجعة السعة عند الحمولات الأعلى',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'عندما تبحث عن مقصورة أرحب من السيدان، تقدم فئة بريميوم خيارًا أوسع من السيدان، مع مراجعة السعة قبل تأكيد الحجز.',
      audienceAr:
        'تناسب العائلات الصغيرة وضيوف الأعمال والمجموعات التي تحتاج مساحة إضافية وفق مراجعة تفاصيل الركاب والحقائب.',
      tripTypesAr:
        'اخترها لانتقالات الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو سفنكس، وكذلك للرحلات الخاصة بين المدن والوجهات المتاحة وفق تفاصيل المسار.',
      customerValueAr:
        'بدل التخمين في المساحة، يراجع التطبيق تفاصيل رحلتك ويعرض السعر المعتمد أو يطلب مراجعة السعة والسعر قبل تأكيد الحجز.',
    },
    experienceBenefits: [
      {
        titleAr: 'مساحة أرحب للركاب والحقائب',
        detailAr: 'توفر مقصورة أوسع مقارنة بالسيدان وتخضع السعة النهائية لمراجعة تفاصيل الركاب والأمتعة.',
      },
      {
        titleAr: 'اختيار مناسب للمجموعات الصغيرة',
        detailAr: 'تساعدك حدود السعة على معرفة ما إذا كانت المجموعة تناسب سيارة واحدة قبل إرسال الطلب.',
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
        altAr: 'سيارة فئة بريميوم أمام المطار',
        imageUrl: premiumHero,
        aspect: '16:9',
        width: 960,
        height: 540,
      },
      {
        id: 'premium-ext-alt',
        altAr: 'مظهر خارجي راقٍ لفئة بريميوم من الوكيل',
        imageUrl: premiumAltExterior,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'premium-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'ملامح خارجية مميزة وإضاءة دقيقة تمنح حضورًا واثقًا على الطريق.',
        altAr: 'تفاصيل التصميم الخارجي لفئة بريميوم',
        imageUrl: premiumFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'تفاصيل المقصورة الداخلية كما تظهر في الصور التوضيحية للفئة.',
        altAr: 'تجربة الجلوس والمساحة الرحبة في فئة بريميوم',
        imageUrl: premiumSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'لقطات توضيحية للمقصورة الداخلية والتجهيزات الظاهرة في السيارة المعروضة.',
        altAr: 'أجواء المقصورة الداخلية لفئة بريميوم',
        imageUrl: premiumInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل تعكس مستوى الجودة في فئة بريميوم',
        imageUrl: premiumFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'متى أختار فئة بريميوم لرحلتي؟',
        answerAr:
          'تناسب بريميوم من يبحثون عن مساحة أوسع من السيدان. تُراجع السعة وفق عدد الركاب والحقائب معًا، وعند تجاوز 3 حقائب تظهر فئة ميني فان للتقييم.',
      },
      {
        questionAr: 'ماذا يحدث إذا كان مع الركاب حقائب كثيرة في فئة بريميوم؟',
        answerAr:
          'عند تجاوز 3 حقائب، تظهر فئة ميني فان تلقائيًا لتقييم الطلب. وتظل ملاءمة الفئة النهائية مرتبطة بعدد الركاب والحقائب معًا.',
      },
      {
        questionAr: 'هل أسعار فئة بريميوم تشمل رسوم المطار والطريق؟',
        answerAr:
          'يعرض التطبيق السعر المعتمد للمسار المختار قبل إرسال الحجز. رحلة العودة تُسعّر بصورة مستقلة، وأي مسار غير مدرج يظهر له طلب عرض سعر.',
      },
    ],
  },

  'mini-van': {
    slug: 'mini-van',
    categoryKey: 'mini_van',
    titleAr: 'ميني فان',
    titleEn: 'Mini Van',
    cardHeadlineAr: 'مجموعة أكبر أو حقائب أكثر؟ افتح تقييم ميني فان وفق السعة',
    cardSummaryAr:
      'فئة ميني فان للعائلات والمجموعات عندما تتجاوز حمولة الرحلة سعة الفئات الأصغر، خاصة عند تجاوز 3 حقائب، مع مراجعة السعة والسعر قبل التأكيد.',
    heroEyebrowAr: 'ليموزين ميني فان للعائلات والمجموعات · Mini Van',
    heroTitleAr: 'لما تكبر المجموعة أو تزيد الحقائب… اختَر ميني فان وفق السعة',
    heroSubtitleAr:
      'خدمة ميني فان من الإسكندرية للمطارات والوجهات المتاحة، للمجموعات والحمولات الأكبر. يوازن التطبيق التقييم وفق عدد الركاب والحقائب معًا، ويُراجع السعر بعد إدخال تفاصيل الرحلة.',
    heroImageUrl: miniVanHero,
    heroImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'للمجموعات — حسب مراجعة السعة',
    luggageSummaryAr: 'تُقيّم مع عدد الركاب (خاصة > 3 حقائب)',
    capacityRuleSummaryAr:
      'تُفتح للتقييم عند تجاوز 3 حقائب أو زيادة عدد الركاب عن الفئات الأصغر، وتُراجع السعة والمركبة مع الإدارة.',
    allocationModeLabelAr: 'متاحة للتقييم ومراجعة السعة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'عندما لا تكفي سعة الفئات الأصغر، يساعدك خيار ميني فان على ترتيب انتقال المجموعة في مركبة مناسبة، وفق قواعد السعة الفعلية للركاب والحقائب معًا.',
      audienceAr:
        'تناسب العائلات والمجموعات والوفود التي تتجاوز حمولتها حدود الفئات الأصغر. لا يعتمد التخصيص على عدد الركاب أو الحقائب منفردًا، بل على الاثنين معًا.',
      tripTypesAr:
        'يمكن طلبها لاستقبال المجموعات من مطار برج العرب أو مطار القاهرة، وللرحلات الخاصة بين الإسكندرية والساحل الشمالي والمدن والوجهات المتاحة.',
      customerValueAr:
        'بدل تقسيم المجموعة أو التخمين في مساحة الأمتعة، أدخل عدد الركاب والحقائب ليحدد النظام الفئة المناسبة، ثم أرسل تفاصيل المسار لمراجعة السعر قبل التأكيد.',
    },
    experienceBenefits: [
      {
        titleAr: 'السعة تحسب الركاب والحقائب معًا',
        detailAr: 'لا يختار النظام الفئة بعدد الحقائب وحده؛ بل يوازن بين الركاب والحقائب وفق مصفوفة السعة المعتمدة.',
      },
      {
        titleAr: 'رتّب انتقال المجموعة في مركبة مناسبة',
        detailAr: 'عندما تسمح السعة، يساعدك التخصيص على جمع المجموعة في مركبة واحدة بدل توزيعها على أكثر من سيارة.',
      },
      {
        titleAr: 'تعرّف على التخصيص قبل التأكيد',
        detailAr: 'أدخل العددين ليظهر التخصيص المناسب، ثم أرسل المسار والموعد لمراجعة السعر قبل التأكيد.',
      },
      {
        titleAr: 'تفاصيل الصعود والمساحة',
        detailAr: 'راجع صور المقصورة وتفاصيل الفئة لتقدير ملاءمتها لاحتياجات مجموعتك.',
      },
    ],
    galleryShots: [
      {
        id: 'minivan-hero-family',
        titleAr: 'رحابة للعائلات والأمتعة',
        captionAr: 'صور توضيحية لفئة ميني فان العائلية؛ وتُراجع السعة وفق عدد الركاب والحقائب معًا.',
        altAr: 'فئة ميني فان العائلية لحمل 5 حقائب',
        imageUrl: miniVanHero,
        aspect: '16:9',
        width: 1000,
        height: 562,
      },
      {
        id: 'minivan-hero-group',
        titleAr: 'مساحة رحبة للمجموعات الكبيرة',
        captionAr: 'مساحة للمجموعات الكبيرة مع تخصيص يراعي عدد الركاب والحقائب معًا.',
        altAr: 'فئة ميني فان الجماعية للمجموعات الكبيرة',
        imageUrl: miniVanGroupHero,
        aspect: '16:9',
        width: 960,
        height: 540,
      },
      {
        id: 'minivan-family-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'تفاصيل المقاعد الداخلية كما تظهر في الصور التوضيحية للمركبة.',
        altAr: 'المقاعد الداخلية المريحة في فئة ميني فان العائلية',
        imageUrl: miniVanFamilySeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'minivan-group-seating',
        titleAr: 'المساحة الداخلية',
        captionAr: 'لقطات توضيحية للمساحة الداخلية في إحدى سيارات فئة ميني فان.',
        altAr: 'المساحة الداخلية الواسعة في فئة ميني فان الجماعية',
        imageUrl: miniVanGroupSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'minivan-front',
        titleAr: 'أناقة التصميم الخارجي',
        altAr: 'تفاصيل التصميم الخارجي لفئة ميني فان',
        imageUrl: miniVanFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'minivan-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل المظهر الخارجي لفئة ميني فان',
        imageUrl: miniVanFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'متى تفتح فئة ميني فان في تطبيق الوكيل؟',
        answerAr:
          'تُفتح فئة ميني فان للتقييم عند تجاوز 3 حقائب أو زيادة عدد الركاب عن حدود السيدان، وتُراجع السعة الفعلية مع الإدارة حسب تفاصيل الرحلة دون فرض تحويل تلقائي.',
      },
      {
        questionAr: 'كيف يتم حساب سعر رحلة ميني فان؟',
        answerAr:
          'نظرًا لاختلاف طبيعة الحمولة والمسارات في فئة ميني فان، لا يظهر سعر آلي ثابت؛ بل يُعرض «السعر بعد مراجعة تفاصيل الرحلة» لتزويدك بعرض السعر الدقيق قبل تأكيد الحجز.',
      },
      {
        questionAr: 'ما الفرق بين فئة ميني فان وفئة ميني فان بريميوم؟',
        answerAr:
          'ميني فان تخضع لمراجعة السعة للمجموعات والحمولات الأكبر حسب تفاصيل الرحلة. أما ميني فان بريميوم فهي فئة مستقلة متاحة حتى 4 ركاب و5 حقائب كحد أقصى.',
      },
    ],
  },

  'mini-van-premium': {
    slug: 'mini-van-premium',
    categoryKey: 'mini_van_premium',
    titleAr: 'ميني فان بريميوم',
    titleEn: 'Premium Mini Van',
    cardHeadlineAr: 'ضيافة أرقى ومساحة محسوبة… لفئة مستقلة حتى 4 ركاب',
    cardSummaryAr:
      'لرحلة خاصة بمستوى ضيافة أعلى، ضمن سعة محددة تصل إلى 4 ركاب و5 حقائب. أرسل تفاصيل المسار والموعد لمراجعة السعر قبل التأكيد.',
    heroEyebrowAr: 'ليموزين ميني فان بريميوم للضيافة الخاصة · Premium Mini Van',
    heroTitleAr: 'استقبال يليق بضيوفك… ميني فان بريميوم حتى 4 ركاب',
    heroSubtitleAr:
      'فئة ضيافة مستقلة بسيارة Kia Carnival 2026. أدخل الوجهة والموعد وعدد الركاب والحقائب لمراجعة ملاءمة السعة والسعر قبل إرسال الحجز.',
    heroImageUrl: carnivalHero,
    heroImageAltAr: 'فئة ميني فان بريميوم الفاخرة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'سعة تُراجع وفق عدد الركاب والحقائب',
    luggageSummaryAr: 'تُراجع مع عدد الركاب',
    capacityRuleSummaryAr:
      'تُراجع ملاءمة الفئة وفق عدد الركاب والحقائب معًا قبل تأكيد الحجز.',
    allocationModeLabelAr: 'فئة مستقلة متاحة عند الطلب وفق مراجعة السعة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'هذه الفئة ليست مجرد خيار لزيادة عدد الركاب؛ إنها فئة مستقلة لمن يريد مقصورة ضيافة أكثر تميزًا ضمن حدود واضحة للركاب والحقائب.',
      audienceAr:
        'تناسب استقبال الضيوف ورحلات الأعمال والعائلات الصغيرة التي تفضّل مستوى ضيافة أعلى، وفق ملاءمة عدد الركاب والحقائب للسيارة المتاحة.',
      tripTypesAr:
        'يمكن طلبها لاستقبال الضيوف من مطار برج العرب أو مطار القاهرة، وللرحلات الخاصة إلى القاهرة والساحل الشمالي والوجهات المتاحة بعد مراجعة المسار.',
      customerValueAr:
        'تختار فئة مستقلة للضيافة بسيارة Kia Carnival 2026، وتُراجع ملاءمة الحمولة والسعر وفق مسار الرحلة وتوقيتها.',
    },
    experienceBenefits: [
      {
        titleAr: 'مقصورة ضيافة مستقلة',
        detailAr: 'تختار فئة مخصصة للضيافة الخاصة بدل الخلط بينها وبين ميني فان المجموعات.',
      },
      {
        titleAr: 'حدود سعة واضحة قبل الطلب',
        detailAr: 'تُراجع ملاءمة عدد الركاب والحقائب قبل إرسال الطلب.',
      },
      {
        titleAr: 'فئة مستقلة لاستقبال الضيوف',
        detailAr: 'يمكن طلبها لاستقبالات المطارات ورحلات الأعمال وفق التوافر وتفاصيل الرحلة.',
      },
      {
        titleAr: 'فئة مستقلة لمن يطلب مستوى أعلى',
        detailAr: 'تظل فئة مستقلة، ويُراجع السعر وفق المسار والموعد وتفاصيل الحمولة.',
      },
    ],
    galleryShots: [
      {
        id: 'vip-van-hero',
        titleAr: 'أناقة التصميم الخارجي',
        captionAr: 'حضور فاخر يليق باستقبالات كبار الشخصيات ورحلات الضيافة الراقية.',
        altAr: 'سيارة فئة ميني فان بريميوم من الوكيل لخدمات الليموزين',
        imageUrl: carnivalHero,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'vip-van-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'تفاصيل المقاعد والمساحة الداخلية كما تظهر في الصورة التوضيحية.',
        altAr: 'مقاعد الركاب الفاخرة في فئة ميني فان بريميوم',
        imageUrl: carnivalVipSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'ملامح راقية تعكس طابع الفخامة الهادئة في كل مشوار.',
        altAr: 'تفاصيل التصميم الخارجي لفئة ميني فان بريميوم',
        imageUrl: carnivalFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'تفاصيل المقصورة الداخلية كما تظهر في السيارة التوضيحية للفئة.',
        altAr: 'أجواء المقصورة الداخلية في فئة ميني فان بريميوم',
        imageUrl: carnivalInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل تعكس الفخامة والجودة في فئة ميني فان بريميوم',
        imageUrl: carnivalFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'ما شروط أهلية حجز فئة ميني فان بريميوم؟',
        answerAr:
          'تُراجع أهلية فئة ميني فان بريميوم وفق عدد الركاب والحقائب معًا، ثم يُحدد الاختيار المناسب قبل تأكيد الحجز.',
      },
      {
        questionAr: 'هل يظهر سعر ثابت لفئة ميني فان بريميوم؟',
        answerAr:
          'نظرًا للطبيعة الفاخرة والمخصصة لهذه الفئة، يتم تحديد السعر بدقة وفق المسار والتوقيت وتعرض حالة التسعير عبارة «السعر بعد مراجعة تفاصيل الرحلة».',
      },
      {
        questionAr: 'كيف أطلب ميني فان بريميوم من الإسكندرية أو المطارات؟',
        answerAr:
          'أدخل نقطة التحرك والوجهة والتاريخ والوقت، ثم عدد الركاب والحقائب ضمن الحد الأقصى للفئة. راجع السعر الذي يظهر بعد مراجعة التفاصيل، ثم أرسل طلب الحجز لتأكيده مع الإدارة.',
      },
    ],
  },
  ,
  van: {
    ...SERVICE_CATEGORIES_CONTENT['mini-van'],
    slug: 'van',
    categoryKey: 'van',
    titleAr: 'فان',
    titleEn: 'Van',
    cardHeadlineAr: 'مجموعة كبيرة؟ انتقال واحد بمساحة محسوبة',
    cardSummaryAr: 'فئة Toyota Hiace M55 2026 للمجموعات الكبيرة، حتى 10 أفراد و10 حقائب كحد أقصى. يُراجع سعر الرحلة وفق الوجهة والتفاصيل.',
    heroEyebrowAr: 'ليموزين فان للمجموعات الكبيرة · Van',
    heroTitleAr: 'عندما تتسع المجموعة… اختَر فئة الفان',
    heroSubtitleAr: 'فئة Van بسيارة Toyota Hiace M55 2026، للمجموعات حتى 10 أفراد و10 حقائب كحد أقصى. أرسل تفاصيل الوجهة والموعد للحصول على عرض السعر قبل التأكيد.',
    heroImageUrl: miniVanGroupHero,
    heroImageAltAr: 'فئة فان Toyota Hiace M55 2026 للمجموعات',
    capacitySummaryAr: 'حتى 10 أفراد',
    luggageSummaryAr: 'حتى 10 حقائب',
    capacityRuleSummaryAr: 'السعة المعتمدة لفئة Toyota Hiace M55 2026 تصل إلى 10 أفراد مع 10 حقائب أو أقل. هذه السعة تخص فئة Van ولا تنطبق على ميني فان أو أي فئة أخرى.',
    allocationModeLabelAr: 'تخصيص Toyota Hiace M55 2026 وفق التوافر',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr: 'فئة مخصصة للمجموعات الكبيرة التي تحتاج إلى الانتقال معًا في مركبة واحدة، مع احتساب الركاب والحقائب ضمن حدود السعة.',
      audienceAr: 'تناسب العائلات الكبيرة والوفود والمجموعات حتى 10 أفراد و10 حقائب كحد أقصى.',
      tripTypesAr: 'يمكن طلبها لانتقالات المطارات والرحلات الخاصة من الإسكندرية إلى القاهرة والساحل الشمالي والوجهات المتاحة.',
      customerValueAr: 'تحدد عدد أفراد المجموعة وحقائبها، ثم يراجع فريق الحجز تفاصيل المسار والسعر قبل اعتماد الطلب.',
    },
    experienceBenefits: [
      { titleAr: 'فئة مخصصة للمجموعات الكبيرة', detailAr: 'تجمع أفراد المجموعة في رحلة واحدة متى ظلت الحمولة ضمن السعة المعتمدة.' },
      { titleAr: 'سعة معلنة بوضوح', detailAr: 'حتى 10 أفراد و10 حقائب أو أقل، وفق السعة المعتمدة لسيارة Toyota Hiace M55 2026.' },
      { titleAr: 'للمطارات والرحلات الخاصة', detailAr: 'يمكن طلب الفئة للانتقالات بين الإسكندرية والمطارات أو للوجهات الأخرى بعد مراجعة المسار.' },
      { titleAr: 'عرض سعر قبل التأكيد', detailAr: 'يُحدد السعر وفق الوجهة وتوقيت الرحلة وتفاصيل الطلب.' },
    ],
    galleryShots: [
      { id: 'van-hiace-exterior', titleAr: 'فئة Toyota Hiace M55', captionAr: 'الصورة تمثل فئة الفان، ويخضع التخصيص للتوافر.', altAr: 'تويوتا هاي إيس M55 فئة فان', imageUrl: miniVanGroupHero, aspect: '16:9', width: 960, height: 540 },
      { id: 'van-hiace-interior', titleAr: 'المساحة الداخلية', captionAr: 'صورة توضيحية للمقصورة الداخلية لفئة الفان.', altAr: 'المقاعد الداخلية لفئة Toyota Hiace M55', imageUrl: miniVanGroupSeating, aspect: '4:3', width: 1200, height: 900 },
    ],
    geoFaqItems: [
      { questionAr: 'كم عدد الركاب والحقائب في فئة Van؟', answerAr: 'تستوعب فئة Toyota Hiace M55 2026 حتى 10 أفراد مع 10 حقائب أو أقل. هذه السعة خاصة بفئة Van وحدها.' },
      { questionAr: 'هل فئة Van هي نفسها Mini Van؟', answerAr: 'لا. Mini Van تمثل Mitsubishi Xpander 2026 بسعة مختلفة، أما Van فهي Toyota Hiace M55 2026 للمجموعات حتى 10 أفراد و10 حقائب.' },
      { questionAr: 'كيف يُحدد سعر رحلة Van؟', answerAr: 'يُراجع السعر وفق الوجهة والموعد وتفاصيل الرحلة، ويصلك عرض السعر قبل تأكيد الحجز.' },
    ],
  },
  luxury: {
    ...SERVICE_CATEGORIES_CONTENT['mini-van-premium'],
    slug: 'luxury',
    categoryKey: 'luxury',
    titleAr: 'لاكجري',
    titleEn: 'Luxury',
    cardHeadlineAr: 'حضور استثنائي لرحلاتك الخاصة',
    cardSummaryAr: 'فئة Luxury بسيارة Mercedes-Benz S-Class 2026 باللون الأسود. تُراجع السعة والسعر وفق تفاصيل الرحلة قبل تأكيد الحجز.',
    heroEyebrowAr: 'ليموزين فاخر · Mercedes-Benz S-Class 2026',
    heroTitleAr: 'تفاصيل حضور تليق بوجهتك',
    heroSubtitleAr: 'فئة Luxury الممثلة بسيارة Mercedes-Benz S-Class 2026 السوداء. أرسل تفاصيل رحلتك لمراجعة التوافر وملاءمة السعة وعرض السعر قبل التأكيد.',
    heroImageUrl: '',
    heroImageAltAr: 'فئة Luxury من الوكيل – Mercedes-Benz S-Class 2026',
    capacitySummaryAr: 'تُراجع وفق تفاصيل الرحلة',
    luggageSummaryAr: 'تُراجع مع عدد الركاب',
    capacityRuleSummaryAr: 'تُراجع ملاءمة عدد الركاب والحقائب قبل قبول الطلب؛ لم تُعلن سعة رقمية لهذه الفئة.',
    allocationModeLabelAr: 'حسب التوافر ومراجعة تفاصيل الطلب',
    pricingHeadlineAr: 'عرض سعر خاص قبل التأكيد',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr: 'فئة Luxury مخصصة لمن يختار مستوى مختلفًا من الحضور في انتقالاته الخاصة.',
      audienceAr: 'تناسب الاستقبالات الخاصة ورحلات الأعمال والمناسبات التي تتطلب فئة ليموزين فاخرة، وفق التوافر.',
      tripTypesAr: 'يمكن طلبها لانتقالات المطارات والرحلات الخاصة من الإسكندرية إلى الوجهات المتاحة بعد مراجعة تفاصيل الرحلة.',
      customerValueAr: 'تحدد الوجهة والموعد وعدد الركاب والحقائب، ثم يصلك رد واضح بشأن التوافر وملاءمة السعة والسعر.',
    },
    experienceBenefits: [
      { titleAr: 'فئة Luxury مستقلة', detailAr: 'خيار منفصل عن فئات السيدان وSUV والميني فان.' },
      { titleAr: 'Mercedes-Benz S-Class 2026', detailAr: 'السيارة التمثيلية للفئة باللون الأسود، مع خضوع التخصيص للتوافر.' },
      { titleAr: 'مراجعة قبل اعتماد الطلب', detailAr: 'تُراجع السعة وتفاصيل الرحلة قبل قبول الحجز.' },
      { titleAr: 'عرض سعر وفق الرحلة', detailAr: 'يُحدد السعر وفق الوجهة والموعد وتوافر الفئة، قبل التأكيد.' },
    ],
    galleryShots: [],
    geoFaqItems: [
      { questionAr: 'ما السيارة التي تمثل فئة Luxury؟', answerAr: 'السيارة التمثيلية لفئة Luxury هي Mercedes-Benz S-Class 2026 باللون الأسود، والتخصيص الفعلي حسب التوافر.' },
      { questionAr: 'كم عدد الركاب والحقائب في فئة Luxury؟', answerAr: 'تُراجع ملاءمة السعة وفق تفاصيل الرحلة؛ لم تُعلن سعة رقمية لهذه الفئة.' },
      { questionAr: 'هل يوجد سعر ثابت لفئة Luxury؟', answerAr: 'يُقدم عرض سعر وفق الوجهة والموعد والتوافر وتفاصيل الرحلة قبل تأكيد الحجز.' },
    ],
  },
};

export const ORDERED_SERVICE_CATEGORY_SPECS: ServiceCategoryMarketingSpec[] = [
  SERVICE_CATEGORIES_CONTENT['sedan-comfort'],
  SERVICE_CATEGORIES_CONTENT.premium,
  SERVICE_CATEGORIES_CONTENT['mini-van'],
  SERVICE_CATEGORIES_CONTENT['mini-van-premium'],
  SERVICE_CATEGORIES_CONTENT.van,
  SERVICE_CATEGORIES_CONTENT.luxury,
];
