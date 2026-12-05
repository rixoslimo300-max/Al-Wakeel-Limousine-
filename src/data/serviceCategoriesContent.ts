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

export const SERVICE_CATEGORY_ALLOCATION_NOTICE_AR = '';

export const SERVICE_CATEGORY_CARD_DISCLAIMER_AR = '';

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
      'لو مسافر بمفردك أو مع مرافقين، اختر سيارة خاصة حتى 3 ركاب و3 حقائب. راجع سعر المسار المعتمد إلى مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي (DBB) قبل إرسال الحجز.',
    heroEyebrowAr: 'ليموزين سيدان للرحلات الفردية والصغيرة · Comfort Sedan',
    heroTitleAr: 'مسافر للمطار؟ اختَر ليموزين سيدان يناسب عددكم وحقائبكم',
    heroSubtitleAr:
      'خدمة ليموزين سيدان خاصة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي (DBB) أو مطار العلمين الدولي (DBB)، مناسبة من راكب واحد حتى 3 ركاب و3 حقائب. أدخل تفاصيل رحلتك لمراجعة السعر المعتمد قبل إرسال الحجز.',
    heroImageUrl: sedanHero,
    heroImageAltAr: 'سيارة فئة سيدان مريحة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: '1–3 ركاب',
    luggageSummaryAr: 'حتى 3 حقائب',
    capacityRuleSummaryAr: 'السعة المعتمدة حتى 3 ركاب و3 حقائب.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'إذا كانت رحلتك فردية أو مع مرافقين، تمنحك فئة السيدان سيارة خاصة لكم وحدكم، دون مشاركة الرحلة مع ركاب آخرين، وبحدود سعة واضحة قبل الاختيار.',
      audienceAr:
        'تناسب المسافر الفردي أو حتى 3 ركاب مع 3 حقائب كحد أقصى؛ عندما تريد ترتيب انتقال خاص من الإسكندرية إلى المطار أو لمشوار داخل المدينة.',
      tripTypesAr:
        'يمكنك اختيارها لرحلات الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي (DBB) أو مطار سفنكس أو مطار العلمين الدولي (DBB)، وللانتقالات الخاصة الأخرى التي يتيحها التطبيق.',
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
          'تناسب فئة سيدان مريحة من راكب واحد حتى 3 ركاب و3 حقائب كحد أقصى. وعند تجاوز أي من الحدين، تظهر الفئة المناسبة وفق قواعد السعة.',
      },
      {
        questionAr: 'ما الفرق بين فئة سيدان مريحة وفئة بريميوم؟',
        answerAr:
          'فئة سيدان مريحة عملية ومناسبة حتى 3 ركاب و3 حقائب بسعر المسار المعتمد للمطارات، بينما تمنحك فئة بريميوم مساحة أوسع بسعة حتى 3 ركاب و4 حقائب، أو 4 ركاب و1–3 حقائب، أو 5 ركاب وحقيبة واحدة كحد أقصى.',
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
      'لفريق صغير أو عائلة تحتاج مساحة أكبر: حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. راجع سعر المسار قبل إرسال الحجز.',
    heroEyebrowAr: 'ليموزين بريميوم للمساحة الأوسع · Premium',
    heroTitleAr: 'لما تحتاج مساحة أكبر… اختَر ليموزين بريميوم من الإسكندرية',
    heroSubtitleAr:
      'فئة بريميوم لرحلات الإسكندرية إلى المطارات والوجهات المتاحة، بسعة تصل إلى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. راجع سعر المسار المعتمد قبل إرسال الحجز.',
    heroImageUrl: premiumHero,
    heroImageAltAr: 'سيارة فئة بريميوم من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'حتى 3 ركاب مع 4 حقائب · 4 ركاب مع 1–3 حقائب · أو 5 ركاب مع حقيبة واحدة كحد أقصى',
    luggageSummaryAr: 'حتى 4 حقائب وفق عدد الركاب',
    capacityRuleSummaryAr:
      'السعة المعتمدة: حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
    allocationModeLabelAr: 'متاحة للاختيار المباشر والتخصيص الذكي',
    pricingHeadlineAr: 'السعر المعتمد يظهر حسب مسار الرحلة',
    supportsAirportFixedPricing: true,
    editorialIntro: {
      natureAr:
        'عندما لا تكفيك حدود السيدان، تمنحك فئة بريميوم مساحة أوسع وارتفاع جلوس أكبر، مع بيان واضح لما تستوعبه من ركاب وحقائب قبل اتخاذ القرار.',
      audienceAr:
        'تتفاوت السعة داخل فئة بريميوم وفق الفئة الفرعية المتاحة؛ ويعرض الحجز الخيارات المتوافقة فقط مع عدد الركاب والحقائب.',
      tripTypesAr:
        'اخترها لانتقالات الإسكندرية إلى مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي (DBB) أو سفنكس أو العلمين الدولي (DBB)، وكذلك للرحلات الخاصة بين المدن والوجهات المتاحة وفق تفاصيل المسار.',
      customerValueAr:
        'بدل التخمين في المساحة، تقارن بين عدد الركاب والحقائب وحدود الفئة قبل الحجز، ثم تراجع سعر المسار المعتمد أو تطلب عرضًا إذا لم يكن مدرجًا.',
    },
    experienceBenefits: [
      {
        titleAr: 'مساحة تناسب الركاب والحقائب',
        detailAr: 'تستوعب حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى، وفق حدود الفئة.',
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
        captionAr: 'خامات جلدية وتفاصيل داخلية منتقاة تضيف طابعًا راقيًا إلى الرحلة.',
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
          'تناسب فئة بريميوم من يحتاج مساحة أوسع؛ ويعرض النظام الفئة عندما تتوافق مع عدد الركاب والحقائب وفق قواعد السعة المعتمدة.',
      },
      {
        questionAr: 'ما السعة المعتمدة لفئة بريميوم؟',
        answerAr:
          'تتاح فئة بريميوم حتى 3 ركاب مع 4 حقائب، أو 4 ركاب مع 1–3 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. ويحدد التخصيص وفق القواعد المعتمدة والتوافر.',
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
    cardHeadlineAr: 'مساحة عائلية مرنة للركاب والحقائب',
    cardSummaryAr:
      'فئة ميني فان للمجموعات الصغيرة: 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. السعر بعد مراجعة تفاصيل الرحلة.',
    heroEyebrowAr: 'ليموزين ميني فان للعائلات · Mini Van',
    heroTitleAr: 'مساحة عائلية أوسع لرحلتك',
    heroSubtitleAr:
      'فئة ميني فان مستقلة بمساحة عائلية عملية، بسعة معتمدة 3 ركاب أو أقل و5 حقائب، أو 5 ركاب وحقيبة واحدة كحد أقصى. أرسل تفاصيل المسار لمراجعة السعر.',
    heroImageUrl: miniVanHero,
    heroImageAltAr: 'الصورة التمثيلية لفئة ميني فان من الوكيل',
    capacitySummaryAr: '3 ركاب أو أقل مع 5 حقائب · أو 5 ركاب مع حقيبة واحدة كحد أقصى',
    luggageSummaryAr: 'حتى 5 حقائب وفق عدد الركاب',
    capacityRuleSummaryAr:
      'السعة المعتمدة: 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع 0–1 حقيبة.',
    allocationModeLabelAr: 'فئة مستقلة وفق السعة المعتمدة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'فئة عائلية مستقلة تمنحك مساحة إضافية عندما تحتاج إلى ترتيب الركاب والحقائب في مركبة واحدة ضمن حدود سعة واضحة.',
      audienceAr:
        'تناسب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. لا تُعتمد التركيبات الأخرى تلقائيًا.',
      tripTypesAr:
        'يمكن طلبها لرحلات المطارات، ومنها مطار العلمين الدولي (DBB)، والانتقالات الخاصة بين الإسكندرية والمدن والوجهات المتاحة.',
      customerValueAr:
        'تظهر ملاءمة الفئة وفق عدد الركاب والحقائب معًا، ويُراجع السعر حسب المسار والموعد قبل تأكيد الطلب.',
    },
    experienceBenefits: [
      {
        titleAr: 'فئة عائلية مستقلة',
        detailAr: 'صورة تمثيلية لمركبة ضمن فئة Mini Van.',
      },
      {
        titleAr: 'سعة محددة بوضوح',
        detailAr: '3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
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
        altAr: 'الصورة التمثيلية لفئة ميني فان',
        imageUrl: miniVanHero,
        aspect: '16:9',
        width: 1000,
        height: 562,
      },
      {
        id: 'xpander-front',
        titleAr: 'تفاصيل التصميم',
        altAr: 'التصميم الأمامي لفئة ميني فان',
        imageUrl: miniVanFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'xpander-seating',
        titleAr: 'المقاعد والمساحة الداخلية',
        altAr: 'المقاعد الداخلية لفئة ميني فان',
        imageUrl: miniVanFamilySeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'xpander-finish',
        titleAr: 'تفاصيل المركبة',
        altAr: 'تفاصيل مركبة فئة ميني فان',
        imageUrl: miniVanFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'ما السعة المعتمدة لفئة Mini Van؟',
        answerAr:
          'تستوعب 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. ويعرض النظام الفئة عند توافق بيانات الرحلة مع هذه الحدود.',
      },
      {
        questionAr: 'ما الفرق بين فئة Mini Van وفئة Van؟',
        answerAr:
          'Mini Van فئة مستقلة للمجموعات الصغيرة، وتناسب 3 ركاب أو أقل مع 5 حقائب أو 5 ركاب مع حقيبة واحدة كحد أقصى. أما Van فهي فئة للمجموعات الأكبر بسعة تصل إلى 10 ركاب و10 حقائب.',
      },
      {
        questionAr: 'كيف أعرف السعر؟',
        answerAr:
          'يُحدد السعر بعد مراجعة تفاصيل المسار والموعد والحمولة، ثم يظهر لك قبل تأكيد الحجز.',
      },
    ],
  },

  van: {
    slug: 'van',
    categoryKey: 'van',
    titleAr: 'فان',
    titleEn: 'Van',
    cardHeadlineAr: 'حل مخصص للمجموعات والحمولات الكبيرة',
    cardSummaryAr:
      'فئة Van للمجموعات حتى 10 ركاب و10 حقائب. أرسل تفاصيل الرحلة لمراجعة السعر.',
    heroEyebrowAr: 'نقل جماعي خاص · Van',
    heroTitleAr: 'مساحة واسعة للمجموعات والرحلات الجماعية',
    heroSubtitleAr:
      'فئة Van مستقلة للمجموعات الكبيرة، بسعة تصل إلى 10 ركاب و10 حقائب. يُراجع السعر وفق المسار والموعد وتفاصيل الرحلة.',
    heroImageUrl: vanHero,
    heroImageAltAr: 'الصورة التمثيلية لفئة Van من الوكيل لخدمات الليموزين',
    capacitySummaryAr: 'حتى 10 ركاب',
    luggageSummaryAr: 'حتى 10 حقائب',
    capacityRuleSummaryAr:
      'السعة القصوى المعتمدة تصل إلى 10 ركاب و10 حقائب، وأي حمولة تتجاوز ذلك تحتاج إلى ترتيب خاص.',
    allocationModeLabelAr: 'تخصيص وفق سعة المجموعات الكبيرة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'فئة مستقلة للرحلات الجماعية والحمولات الكبيرة، مع مساحة داخلية واسعة وتنظيم يناسب انتقال المجموعة معًا.',
      audienceAr:
        'تناسب المجموعات حتى 10 ركاب و10 حقائب، وفق الحد الأقصى المعتمد للفئة.',
      tripTypesAr:
        'يمكن طلبها لانتقالات المطارات والرحلات الخاصة بين الإسكندرية والمدن والساحل الشمالي والوجهات المتاحة.',
      customerValueAr:
        'تُراجع تفاصيل الحمولة والمسار والموعد لتحديد السعر المناسب قبل إرسال تأكيد الحجز.',
    },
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
        altAr: 'صورة تمثيلية لمركبة فئة Van',
        imageUrl: vanHero,
        aspect: '16:9',
        width: 1000,
        height: 562,
      },
      {
        id: 'hiace-seating',
        titleAr: 'المقصورة الداخلية',
        altAr: 'المقاعد الداخلية لفئة Van',
        imageUrl: vanSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'ما الفرق بين Van وMini Van؟',
        answerAr:
          'Van فئة مستقلة للمجموعات حتى 10 ركاب و10 حقائب، أما Mini Van فهي فئة للمجموعات الصغيرة 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى.',
      },
      {
        questionAr: 'هل يمكن حجز Van لأكثر من 10 ركاب أو 10 حقائب؟',
        answerAr:
          'الحد الأقصى المعتمد هو 10 ركاب و10 حقائب. أي زيادة تحتاج إلى مراجعة وترتيب خاص قبل التأكيد.',
      },
      {
        questionAr: 'كيف يتم تحديد سعر رحلة Van؟',
        answerAr:
          'يظهر السعر بعد مراجعة المسار والموعد وعدد الركاب والحقائب، ولا يتم افتراض سعر غير مسجل.',
      },
    ],
  },

  'mini-van-premium': {
    slug: 'mini-van-premium',
    categoryKey: 'mini_van_premium',
    titleAr: 'ميني فان فخمة',
    titleEn: 'Premium Mini Van',
    cardHeadlineAr: 'ضيافة أرقى ومساحة محسوبة ضمن سعة معتمدة',
    cardSummaryAr:
      'لرحلة خاصة بمستوى ضيافة أعلى، ضمن سعة محددة: 3 ركاب مع 5 حقائب أو 5 ركاب مع حقيبة واحدة كحد أقصى. أرسل تفاصيل المسار والموعد لمراجعة السعر قبل التأكيد.',
    heroEyebrowAr: 'ليموزين ميني فان فخمة للضيافة الخاصة · Premium Mini Van',
    heroTitleAr: 'استقبال يليق بضيوفك… ميني فان فخمة',
    heroSubtitleAr:
      'فئة ضيافة مستقلة لرحلات الإسكندرية والمطارات، تستوعب 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى. أدخل الوجهة والموعد والحمولة لطلب مراجعة السعر قبل إرسال الحجز.',
    heroImageUrl: carnivalHero,
    heroImageAltAr: 'فئة ميني فان فخمة الفاخرة من الوكيل لخدمات الليموزين',
    capacitySummaryAr: '3 ركاب أو أقل مع 5 حقائب · أو 5 ركاب مع حقيبة واحدة كحد أقصى',
    luggageSummaryAr: 'حتى 5 حقائب كحد أقصى',
    capacityRuleSummaryAr:
      'السعة المعتمدة: 3 ركاب مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى.',
    allocationModeLabelAr: 'فئة مستقلة وفق السعة المعتمدة',
    pricingHeadlineAr: 'السعر بعد مراجعة تفاصيل الرحلة',
    supportsAirportFixedPricing: false,
    editorialIntro: {
      natureAr:
        'هذه الفئة ليست مجرد خيار لزيادة عدد الركاب؛ إنها فئة مستقلة لمن يريد مقصورة ضيافة أكثر تميزًا ضمن حدود واضحة للركاب والحقائب.',
      audienceAr:
        'تناسب استقبال الضيوف ورحلات الأعمال والعائلات الصغيرة التي تفضّل مستوى ضيافة أعلى، ضمن السعة المعتمدة: 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى كحد أقصى.',
      tripTypesAr:
        'يمكن طلبها لاستقبال الضيوف من مطار برج العرب أو مطار القاهرة أو مطار العلمين الدولي (DBB) أو مطار العلمين الدولي (DBB)، وللرحلات الخاصة إلى القاهرة والساحل الشمالي والوجهات المتاحة بعد مراجعة المسار.',
      customerValueAr:
        'تعرف حدود الفئة قبل الطلب، وتختار مقصورة ضيافة مستقلة تتسع 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى، مع مراجعة السعر وفق مسار الرحلة وتوقيتها.',
    },
    experienceBenefits: [
      {
        titleAr: 'مقصورة ضيافة مستقلة',
        detailAr: 'تختار فئة مخصصة للضيافة الخاصة بدل الخلط بينها وبين ميني فان المجموعات.',
      },
      {
        titleAr: 'حدود سعة واضحة قبل الطلب',
        detailAr: 'تستوعب 3 ركاب أو أقل و5 حقائب أو 5 ركاب وحقيبة واحدة كحد أقصى؛ راجع الأعداد قبل إرسال الطلب.',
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
        altAr: 'سيارة فئة ميني فان فخمة من الوكيل لخدمات الليموزين',
        imageUrl: carnivalHero,
        aspect: '16:9',
        width: 1000,
        height: 558,
      },
      {
        id: 'vip-van-seating',
        titleAr: 'تجربة الجلوس والرحابة',
        captionAr: 'مقاعد رحبة ومريحة تمنح ركاب الفئة أعلى مستويات الاسترخاء.',
        altAr: 'مقاعد الركاب الفاخرة في فئة ميني فان فخمة',
        imageUrl: carnivalVipSeating,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-front',
        titleAr: 'تفاصيل التصميم',
        captionAr: 'ملامح راقية تعكس طابع الفخامة الهادئة في كل مشوار.',
        altAr: 'تفاصيل التصميم الخارجي لفئة ميني فان فخمة',
        imageUrl: carnivalFront,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-interior',
        titleAr: 'أجواء المقصورة الداخلية',
        captionAr: 'مقصورة هادئة بتجهيزات جلدية متكاملة ومعايير ضيافة تنفيذية.',
        altAr: 'أجواء المقصورة الداخلية في فئة ميني فان فخمة',
        imageUrl: carnivalInterior,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
      {
        id: 'vip-van-finish',
        titleAr: 'تفاصيل تعكس مستوى الفئة',
        altAr: 'تفاصيل تعكس الفخامة والجودة في فئة ميني فان فخمة',
        imageUrl: carnivalFinish,
        aspect: '4:3',
        width: 1200,
        height: 900,
      },
    ],
    geoFaqItems: [
      {
        questionAr: 'ما شروط أهلية حجز فئة ميني فان فخمة؟',
        answerAr:
          'تتاح فئة ميني فان فخمة 3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع حقيبة واحدة كحد أقصى. التركيبات الأخرى لا تُعتمد تلقائيًا.',
      },
      {
        questionAr: 'هل يظهر سعر ثابت لفئة ميني فان فخمة؟',
        answerAr:
          'نظرًا للطبيعة الفاخرة والمخصصة لهذه الفئة، يتم تحديد السعر بدقة وفق المسار والتوقيت وتعرض حالة التسعير عبارة «السعر بعد مراجعة تفاصيل الرحلة».',
      },
      {
        questionAr: 'كيف أطلب ميني فان فخمة من الإسكندرية أو المطارات؟',
        answerAr:
          'أدخل نقطة التحرك والوجهة والتاريخ والوقت، ثم عدد الركاب والحقائب ضمن الحد الأقصى للفئة. راجع السعر الذي يظهر بعد مراجعة التفاصيل، ثم أرسل طلب الحجز لتأكيده مع الإدارة.',
      },
    ],
  },
};

export const ORDERED_SERVICE_CATEGORY_SPECS: ServiceCategoryMarketingSpec[] = [
  SERVICE_CATEGORIES_CONTENT['sedan-comfort'],
  SERVICE_CATEGORIES_CONTENT.premium,
  SERVICE_CATEGORIES_CONTENT['mini-van'],
  SERVICE_CATEGORIES_CONTENT['mini-van-premium'],
  SERVICE_CATEGORIES_CONTENT.van,
];
