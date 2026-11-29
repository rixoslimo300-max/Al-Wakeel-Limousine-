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
import luxuryExecutiveHero from '../../assets_originals/fleet_executive_sedan_1795701996525.jpg';
import vanHero from '../assets/images/fleet_toyota_hiace_m55.webp';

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
      'خدمة ليموزين سيدان خاصة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة، مناسبة من فرد واحد حتى 3 أفراد و3 حقائب. أدخل تفاصيل رحلتك لمراجعة السعر المعتمد قبل إرسال الحجز.',
    heroImageUrl: sedanHero,
    heroImageAltAr: 'سيارة فئة سيدان مريحة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: '1–3 أفراد',
    luggageSummaryAr: 'حتى 3 حقائب',
    capacityRuleSummaryAr: 'تُقبل وفق السعة المعتمدة حتى 3 أفراد و3 حقائب.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'إذا كانت رحلتك فردية أو مع مرافقين، تمنحك فئة السيدان سيارة خاصة لكم وحدكم، دون مشاركة الرحلة مع ركاب آخرين، وبحدود سعة واضحة قبل الاختيار.',
      audienceAr:
        'تناسب من فرد واحد حتى 3 أفراد و3 حقائب كحد أقصى؛ عندما تريد ترتيب انتقال خاص من الإسكندرية إلى المطار أو لمشوار داخل المدينة.',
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
          'تناسب فئة سيدان مريحة من فرد واحد حتى 3 أفراد و3 حقائب.',
      },
      {
        questionAr: 'ما الفرق بين فئة سيدان مريحة وفئة بريميوم؟',
        answerAr:
          'فئة سيدان مريحة عملية ومناسبة حتى 3 أفراد و3 حقائب بسعر المسار المعتمد، بينما تمنحك فئة بريميوم مقصورة أرحب وارتفاعًا أكبر ومساحة أوسع تخضع لمراجعة السعة حسب تفاصيل الركاب والحقائب.',
      },
      {
        questionAr: 'هل يتم تحديد موديل سيارة معين عند حجز فئة سيدان مريحة؟',
        answerAr:
          'يختار العميل فئة الخدمة (سيدان مريحة)، وتتولى شركة الوكيل لخدمات الليموزين تخصيص السيارة الفعلية الأحدث والمتاحة من نفس المستوى وفق تفاصيل الرحلة.',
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
      'فئة بريميوم تستوعب حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب. بعض سيارات الفئة لها حد 3 أفراد و3 حقائب؛ راجع تفاصيل الرحلة قبل التأكيد.',
    heroEyebrowAr: 'ليموزين بريميوم للمساحة الأوسع · Premium',
    heroTitleAr: 'لما تحتاج مساحة أكبر… اختَر ليموزين بريميوم من الإسكندرية',
    heroSubtitleAr:
      'تضم فئة بريميوم سيارات بسعات مختلفة: حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب لبعض السيارات، بينما تصل سعة Tucson وSportage إلى 3 أفراد و3 حقائب. يراجع المكتب التخصيص الفعلي قبل التأكيد.',
    heroImageUrl: premiumHero,
    heroImageAltAr: 'سيارة فئة بريميوم من الوكيل لخدمات الليموزين',
    capacitySummaryAr: '3 أفراد/4 حقائب أو 5 أفراد/حقيبة واحدة',
    luggageSummaryAr: 'تختلف حسب السيارة المخصصة',
    capacityRuleSummaryAr:
      'S07 وJetour X70: حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب. Tucson وSportage: حتى 3 أفراد و3 حقائب. التركيبات الأخرى تخضع لمراجعة الإدارة.',
    allocationModeLabelAr: 'متاحة للاختيار مع مراجعة السعة عند الحمولات الأعلى',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'عندما تبحث عن مقصورة أرحب من السيدان، تمنحك فئة بريميوم مساحة أوسع وارتفاع جلوس أكبر مع وضوح في مراجعة السعة قبل التأكيد.',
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
        captionAr: 'مقاعد جلدية مطرزة بمساحة أرجل واسعة وسقف بانورامي مضيء.',
        altAr: 'تجربة الجلوس والمساحة الرحبة في فئة بريميوم',
        imageUrl: premiumSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'premium-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'خامات جلدية وهدوء داخلي يمنح الركاب راحة واضحة طوال الرحلة.',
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
          'تختلف السعة داخل بريميوم حسب السيارة: S07 وJetour X70 حتى 3 أفراد و4 حقائب أو أقل، أو 5 أفراد بحقيبة واحدة أو دون حقائب؛ Tucson وSportage حتى 3 أفراد و3 حقائب.',
      },
      {
        questionAr: 'ماذا يحدث إذا كان مع الركاب حقائب كثيرة في فئة بريميوم؟',
        answerAr:
          'إذا كانت تركيبة الركاب والحقائب خارج السعة المعتمدة للسيارة، لا يعتمد التطبيق الحجز تلقائيًا؛ يرسل الطلب لمراجعة الإدارة وتحديد الفئة الملائمة.',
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
      'فئة ميني فان بسعة معتمدة حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
    heroEyebrowAr: 'ليموزين ميني فان للعائلات والمجموعات · Mini Van',
    heroTitleAr: 'لما تكبر المجموعة أو تزيد الحقائب… اختَر ميني فان وفق السعة',
    heroSubtitleAr:
      'خدمة ميني فان من الإسكندرية للمطارات والوجهات المتاحة، للمجموعات والحمولات الأكبر. يوازن التطبيق التقييم وفق عدد الركاب والحقائب معًا، ويُراجع السعر بعد إدخال تفاصيل الرحلة.',
    heroImageUrl: miniVanHero,
    heroImageAltAr: 'فئة ميني فان للعائلات والمجموعات من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'للمجموعات — حسب مراجعة السعة',
    luggageSummaryAr: 'حتى 3 أفراد و5 حقائب أو 5 أفراد بحقيبة واحدة',
    capacityRuleSummaryAr:
      'تُحدد وفق السعة المعتمدة: حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب؛ الحالات الأخرى مراجعة إدارية.',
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
        captionAr: 'مركبة ميني فان مهيأة حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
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
        captionAr: 'ترتيب مقاعد مريح مع فتحات تكييف سقفي مستقل للعائلات.',
        altAr: 'المقاعد الداخلية المريحة في فئة ميني فان العائلية',
        imageUrl: miniVanFamilySeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'minivan-group-seating',
        titleAr: 'المساحة الداخلية',
        captionAr: 'صفوف مقاعد متعددة بسقف مرتفع وممر مريح للرحلات الجماعية.',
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
          'تُحدد فئة ميني فان وفق السعة المعتمدة: حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب. التركيبات الأخرى تخضع لمراجعة الإدارة.',
      },
      {
        questionAr: 'كيف يتم حساب سعر رحلة ميني فان؟',
        answerAr:
          'نظرًا لاختلاف طبيعة الحمولة والمسارات في فئة ميني فان، لا يظهر سعر آلي ثابت؛ بل يُعرض «السعر بعد مراجعة تفاصيل الرحلة» لتزويدك بعرض السعر الدقيق قبل تأكيد الحجز.',
      },
      {
        questionAr: 'ما الفرق بين فئة ميني فان وفئة ميني فان بريميوم؟',
        answerAr:
          'ميني فان بريميوم فئة مستقلة وتخضع لنفس السعة المعتمدة: حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
      },
    ],
  },

  'mini-van-premium': {
    slug: 'mini-van-premium',
    categoryKey: 'mini_van_premium',
    titleAr: 'ميني فان بريميوم',
    titleEn: 'Premium Mini Van',
    cardHeadlineAr: 'ضيافة أرقى ومساحة محسوبة… لفئة مستقلة',
    cardSummaryAr:
      'لرحلة خاصة بمستوى ضيافة أعلى، وفق سعة معتمدة حتى 3 أفراد و5 حقائب أو 5 أفراد بحقيبة واحدة أو دون حقائب. أرسل تفاصيل المسار والموعد لمراجعة السعر قبل التأكيد.',
    heroEyebrowAr: 'ليموزين ميني فان بريميوم للضيافة الخاصة · Premium Mini Van',
    heroTitleAr: 'استقبال يليق بضيوفك… ميني فان بريميوم',
    heroSubtitleAr:
      'فئة ضيافة مستقلة لرحلات الإسكندرية والمطارات، بسعة حتى 3 أفراد و5 حقائب أو 5 أفراد بحقيبة واحدة أو دون حقائب. أدخل الوجهة والموعد والحمولة لطلب مراجعة السعر قبل إرسال الحجز.',
    heroImageUrl: carnivalHero,
    heroImageAltAr: 'فئة ميني فان بريميوم الفاخرة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'حتى 3 أفراد أو 5 أفراد بحمولة خفيفة',
    luggageSummaryAr: 'حتى 5 حقائب حسب عدد الركاب',
    capacityRuleSummaryAr:
      'فئة مستقلة تشترط تحقق الحدين معًا: لا يزيد الركاب عن 4، ولا تزيد الحقائب عن 5.',
    allocationModeLabelAr: 'فئة مستقلة بسعة 3 أفراد/5 حقائب أو 5 أفراد/حقيبة واحدة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'هذه الفئة ليست مجرد خيار لزيادة عدد الركاب؛ إنها فئة مستقلة لمن يريد مقصورة ضيافة أكثر تميزًا ضمن حدود واضحة للركاب والحقائب.',
      audienceAr:
        'تناسب استقبال الضيوف ورحلات الأعمال وفق السعة المعتمدة: 3 أفراد و5 حقائب أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
      tripTypesAr:
        'يمكن طلبها لاستقبال الضيوف من مطار برج العرب أو مطار القاهرة، وللرحلات الخاصة إلى القاهرة والساحل الشمالي والوجهات المتاحة بعد مراجعة المسار.',
      customerValueAr:
        'تعرف حدود الفئة قبل الطلب، وتختار مقصورة ضيافة مستقلة وفق السعة المعتمدة، مع مراجعة السعر حسب مسار الرحلة وتوقيتها.',
    },
    experienceBenefits: [
      {
        titleAr: 'مقصورة ضيافة مستقلة',
        detailAr: 'تختار فئة مخصصة للضيافة الخاصة بدل الخلط بينها وبين ميني فان المجموعات.',
      },
      {
        titleAr: 'حدود سعة واضحة قبل الطلب',
        detailAr: 'تستوعب حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب.',
      },
      {
        titleAr: 'تجهيزات تناسب استقبال الضيوف',
        detailAr: 'يمكن طلبها لاستقبالات المطارات ورحلات الأعمال وفق تجهيزات الفئة المتاحة.',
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
        captionAr: 'مقاعد رحبة ومريحة تمنح ركاب الفئة أعلى مستويات الاسترخاء.',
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
        captionAr: 'مقصورة هادئة بتجهيزات جلدية متكاملة ومعايير ضيافة تنفيذية.',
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
          'تتاح فئة ميني فان بريميوم إذا كان عدد الركاب 1–4 وعدد الحقائب 0–5. إذا تجاوزت أحد الحدين، يوجّهك النظام إلى فئة أخرى مناسبة للسعة.',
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
  'van': {
    slug: 'van', categoryKey: 'van', titleAr: 'فان', titleEn: 'Van',
    cardHeadlineAr: 'للمجموعات الكبيرة… انتقال واحد بمساحة محسوبة',
    cardSummaryAr: 'فئة فان مستقلة بسيارة تويوتا هاي إيس M55 بسعة معتمدة تصل إلى 10 أفراد و10 حقائب. السعر بعد مراجعة تفاصيل الرحلة.',
    heroEyebrowAr: 'نقل خاص للمجموعات · VAN', heroTitleAr: 'مساحة أوسع لمجموعتك في رحلة واحدة',
    heroSubtitleAr: 'فئة فان مخصصة للمجموعات الكبيرة باستخدام تويوتا هاي إيس M55، بسعة تشغيلية تصل إلى 10 أفراد و10 حقائب. يتم تأكيد تفاصيل الرحلة والسعر قبل الحجز.',
    heroImageUrl: vanHero, heroImageAltAr: 'فئة فان للمجموعات من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'حتى 10 أفراد', luggageSummaryAr: 'حتى 10 حقائب',
    capacityRuleSummaryAr: 'السعة المعتمدة تصل إلى 10 أفراد و10 حقائب؛ الحالات المختلفة تحتاج مراجعة الإدارة.',
    allocationModeLabelAr: 'تخصيص بعد مراجعة تفاصيل الرحلة', pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة', supportsAirportFixedPricing: false,
    editorialIntro: { natureAr: 'فئة انتقال خاصة للمجموعات الكبيرة عندما لا تكون السيارة الفردية أو الميني فان مناسبة.', audienceAr: 'تناسب المجموعات والوفود والرحلات السياحية حتى 10 أفراد و10 حقائب.', tripTypesAr: 'لانتقالات المطارات والرحلات بين المدن والوجهات السياحية وفق مراجعة المسار.', customerValueAr: 'تجمع المجموعة في سيارة واحدة مع مراجعة السعة والسعر قبل اعتماد الحجز.' },
    experienceBenefits: [{ titleAr: 'مساحة للمجموعات', detailAr: 'حل مخصص للمجموعات الكبيرة حتى السعة المعتمدة.' }, { titleAr: 'سيارة فان مستقلة', detailAr: 'تعتمد الفئة على تويوتا هاي إيس M55.' }, { titleAr: 'مراجعة قبل التأكيد', detailAr: 'يتم تأكيد الحمولة والسعر قبل اعتماد الطلب.' }],
    galleryShots: [{ id: 'van-hero', titleAr: 'تويوتا هاي إيس M55', captionAr: 'فئة فان للانتقالات الخاصة بالمجموعات.', altAr: 'تويوتا هاي إيس M55 ضمن فئة فان', imageUrl: vanHero, aspect: '16:9', width: 960, height: 540 }],
    geoFaqItems: [{ questionAr: 'ما سعة فئة الفان؟', answerAr: 'السعة المعتمدة تصل إلى 10 أفراد و10 حقائب. أي تركيبة مختلفة تخضع لمراجعة الإدارة.' }, { questionAr: 'هل يظهر سعر ثابت لفئة الفان؟', answerAr: 'يتم تحديد السعر بعد مراجعة المسار والموعد وتفاصيل الرحلة.' }],
  },
  'luxury': {
    slug: 'luxury', categoryKey: 'luxury', titleAr: 'لاكجيري', titleEn: 'Luxury',
    cardHeadlineAr: 'حضور تنفيذي استثنائي… لفئة لاكجيري مستقلة',
    cardSummaryAr: 'تجربة انتقال تنفيذية ترتبط تشغيليًا بمرسيدس S-Class 2026 السوداء، مع خضوع السيارة الفعلية للتوافر ومراجعة السعة والسعر.',
    heroEyebrowAr: 'خدمة تنفيذية فائقة التميز · LUXURY', heroTitleAr: 'حين تكون الرحلة جزءًا من حضورك',
    heroSubtitleAr: 'فئة لاكجيري مستقلة للانتقالات التنفيذية والاستقبالات الخاصة، وترتبط تشغيليًا بمرسيدس S-Class 2026 باللون الأسود؛ السيارة الفعلية حسب التوافر، والسعة والسعر بعد مراجعة تفاصيل الرحلة.',
    heroImageUrl: luxuryExecutiveHero, heroImageAltAr: 'صورة تمثيلية لفئة لاكجيري التنفيذية',
    capacitySummaryAr: 'تُحدد بعد مراجعة الرحلة', luggageSummaryAr: 'تُراجع وفق الحمولة',
    capacityRuleSummaryAr: 'لا يعرض التطبيق حدًا افتراضيًا للركاب أو الحقائب قبل مراجعة السعة التشغيلية.',
    allocationModeLabelAr: 'طلب خاص بمراجعة إدارية', pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة', supportsAirportFixedPricing: false,
    editorialIntro: { natureAr: 'فئة مستقلة للانتقالات التنفيذية التي تتطلب مستوى أعلى من الحضور والخصوصية، وليست ترقية شكلية لفئة بريميوم.', audienceAr: 'مناسبة لرجال الأعمال والضيوف والاستقبالات الرسمية والانتقالات التنفيذية الخاصة.', tripTypesAr: 'للمطارات والاجتماعات والانتقالات الخاصة بعد مراجعة التوافر والسعة والمسار.', customerValueAr: 'تحدد طلبك على فئة لاكجيري بوضوح، ثم تتولى الشركة تأكيد ملاءمة السيارة والسعر قبل اعتماد الحجز.' },
    experienceBenefits: [{ titleAr: 'فئة مستقلة', detailAr: 'تظهر لاكجيري كاختيار منفصل عن بريميوم وميني فان بريميوم.' }, { titleAr: 'حضور تنفيذي', detailAr: 'ترتبط الفئة تشغيليًا بمرسيدس S-Class 2026 السوداء، دون ضمان موديل بعينه للعميل.' }, { titleAr: 'تأكيد قبل الالتزام', detailAr: 'لا يفترض التطبيق سعة أو سعرًا؛ تتم مراجعة تفاصيل الرحلة أولًا.' }],
    galleryShots: [{ id: 'luxury-hero', titleAr: 'فئة لاكجيري', captionAr: 'صورة تمثيلية لطبيعة الخدمة التنفيذية؛ السيارة الفعلية يحددها المكتب عند التأكيد.', altAr: 'صورة تمثيلية لفئة لاكجيري', imageUrl: luxuryExecutiveHero, aspect: '16:9', width: 1200, height: 675 }],
    geoFaqItems: [{ questionAr: 'ما السيارة المرتبطة بفئة لاكجيري؟', answerAr: 'تعتمد الفئة تشغيليًا على مرسيدس S-Class 2026 باللون الأسود، ويظل تخصيص السيارة الفعلية خاضعًا للتوافر.' }, { questionAr: 'هل توجد سعة أو أسعار ثابتة لفئة لاكجيري؟', answerAr: 'يتم تأكيد السعة والسعر بعد مراجعة عدد الركاب والحقائب والمسار والموعد.' }],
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
