import { PricingRule, ServiceCategoryKey } from '../types';

export const OFFICIAL_WHATSAPP_NUMBER = '+201000053774';
export const OFFICIAL_WHATSAPP_BASE_URL = 'https://wa.me/201000053774';
export const OFFICIAL_TEL_HREF = 'tel:+201000053774';

export const UNLISTED_ROUTE_QUOTE_MESSAGE_AR = 'يرجى التواصل معنا للحصول على عرض سعر خاص';
export const CAPACITY_REVIEW_QUOTE_MESSAGE_AR = 'السعر بعد مراجعة السعة وتفاصيل الرحلة';

/** Flight details are relevant only when the customer is being picked up from an airport. */
export function shouldShowAirportFlightFields(tripType: string | undefined | null): boolean {
  return tripType?.trim() === 'استقبال من المطار';
}

/** Return-leg flight details are shown only when the return pickup point is an airport. */
export function shouldShowAirportFlightFieldsForRoute(origin: string | undefined | null): boolean {
  return typeof origin === 'string' && origin.trim().includes('مطار');
}

/** Special-occasion details are relevant only for private or tourist trips. */
export function shouldShowOccasionContext(tripType: string | undefined | null): boolean {
  return tripType?.trim() === 'رحلة خاصة أو سياحية';
}

export interface PremiumUpgradeAdviceInput {
  tripType: string;
  isSpecialOccasionBooking: boolean;
  occasionType?: string;
  hasReturnTrip: boolean;
  pickupLocation: string;
  passengersCount: number;
  luggageCount: number;
}

export interface PremiumUpgradeAdvice {
  headline: string;
  body: string;
}

/** Contextual, truthful Premium guidance. It never invents scarcity or service features. */
export function getPremiumUpgradeAdvice(input: PremiumUpgradeAdviceInput): PremiumUpgradeAdvice {
  if (input.isSpecialOccasionBooking && shouldShowOccasionContext(input.tripType)) {
    const occasion = input.occasionType?.trim();
    return {
      headline: occasion ? `رحلتك مرتبطة بـ${occasion}` : 'تفاصيل المناسبة تبدأ من أول المشوار',
      body: 'إذا كانت المناسبة تتطلب مستوى خدمة مختلفًا، قارن فئة Premium بالفئة الأساسية واختر الأنسب لاحتياجك. تظل الفئة الأساسية خيارًا كاملًا متى كانت سعتها مناسبة.',
    };
  }

  if (shouldShowAirportFlightFields(input.tripType) || shouldShowAirportFlightFieldsForRoute(input.pickupLocation)) {
    return {
      headline: 'بداية رحلتك من المطار تستحق اختيارًا مناسبًا',
      body: 'إذا كنت تفضّل مساحة أوسع من السيدان، قارن فئة Premium بتفاصيلها واختر وفق احتياجك الفعلي.',
    };
  }

  if (input.passengersCount >= 3 || input.luggageCount >= 3) {
    return {
      headline: 'راجع المساحة المتاحة قبل تثبيت اختيارك',
      body: 'تختلف سعة SUV بريميوم حسب السيارة: سوايست S07 وجيتور X70 حتى 3 أفراد مع 4 حقائب أو أقل، أو 5 أفراد مع حقيبة واحدة أو بدون؛ وتوسان وسبورتاج حتى 3 أفراد و3 حقائب. أما السيدان فتناسب حتى 3 أفراد و3 حقائب.',
    };
  }

  if (input.hasReturnTrip) {
    return {
      headline: 'فكّر في مستوى التجربة خلال الرحلتين',
      body: 'عند ترتيب الذهاب والعودة معًا، يمكنك مقارنة الفئتين واختيار المستوى الذي تفضّله في مشوارك. لا يلزم اختيار Premium؛ المهم أن يناسبك القرار.',
    };
  }

  return {
    headline: 'قارن ما تحصل عليه، لا السعر وحده',
    body: 'إذا كانت سعة أكبر وفئة SUV أقرب لتوقعاتك، فقد تكون Premium اختيارًا أنسب. أما إذا كانت السيدان تفي باحتياجك، فاحتفظ بها دون تردد.',
  };
}

/**
 * Returns a date-input value in the user's local timezone.
 * Avoids UTC date shifts around midnight in regions ahead of UTC.
 */
export function getLocalDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface ServiceCategoryMeta {
  key: ServiceCategoryKey;
  code: string;
  titleAr: string;
  titleEn: string;
  fullLabelAr: string;
  descriptionAr: string;
  legacyVehicleCategoryId: string;
  minPassengers: number;
  maxPassengers: number | null;
  maxLuggage: number | null;
  capacitySummaryAr: string;
}

export const SERVICE_CATEGORIES: Record<ServiceCategoryKey, ServiceCategoryMeta> = {
  sedan_comfort: {
    key: 'sedan_comfort',
    code: 'COMFORT SEDAN',
    titleAr: 'سيدان مريحة',
    titleEn: 'Comfort Sedan',
    fullLabelAr: 'Comfort Sedan — سيدان مريحة',
    descriptionAr:
      'انتقال خاص للأفراد والرحلات الصغيرة حتى 3 أفراد و3 حقائب.',
    legacyVehicleCategoryId: 'sedan-luxury',
    minPassengers: 1,
    maxPassengers: 3,
    maxLuggage: 3,
    capacitySummaryAr: 'حتى 3 أفراد · حتى 3 حقائب',
  },
  suv_premium: {
    key: 'suv_premium',
    code: 'PREMIUM',
    titleAr: 'بريميوم',
    titleEn: 'Premium',
    fullLabelAr: 'Premium — بريميوم',
    descriptionAr:
      'فئة SUV تضم سيارات تختلف سعتها حسب الطراز؛ تُراجع ملاءمة عدد الركاب والحقائب وفق السيارة المتاحة.',
    legacyVehicleCategoryId: 'vip-suv',
    minPassengers: 1,
    maxPassengers: null,
    maxLuggage: null,
    capacitySummaryAr: 'تختلف حسب السيارة · تُراجع وفق الطراز والحمولة',
  },
  mini_van: {
    key: 'mini_van',
    code: 'MINI VAN',
    titleAr: 'ميني فان',
    titleEn: 'Mini Van',
    fullLabelAr: 'MINI VAN — ميني فان',
    descriptionAr:
      'فئة Mitsubishi Xpander 2026، وتناسب حتى 3 أفراد مع 5 حقائب أو أقل، أو حتى 5 أفراد مع حقيبة واحدة أو بدون.',
    legacyVehicleCategoryId: 'family-van',
    minPassengers: 1,
    maxPassengers: 5,
    maxLuggage: 5,
    capacitySummaryAr: '3 أفراد مع 5 حقائب أو أقل · 5 أفراد مع حقيبة واحدة أو بدون',
  },
  mini_van_premium: {
    key: 'mini_van_premium',
    code: 'PREMIUM MINI VAN',
    titleAr: 'ميني فان بريميوم',
    titleEn: 'Premium Mini Van',
    fullLabelAr: 'Premium Mini Van — ميني فان بريميوم',
    descriptionAr:
      'فئة Kia Carnival 2026، وتناسب حتى 3 أفراد مع 5 حقائب أو أقل، أو حتى 5 أفراد مع حقيبة واحدة أو بدون.',
    legacyVehicleCategoryId: 'premium-minivan',
    minPassengers: 1,
    maxPassengers: 5,
    maxLuggage: 5,
    capacitySummaryAr: '3 أفراد مع 5 حقائب أو أقل · 5 أفراد مع حقيبة واحدة أو بدون',
  },
  van: {
    key: 'van', code: 'VAN', titleAr: 'فان', titleEn: 'Van', fullLabelAr: 'Van — فان',
    descriptionAr: 'فئة Toyota Hiace M55 2026 حتى 10 أفراد و10 حقائب كحد أقصى.',
    legacyVehicleCategoryId: 'toyota-hiace-m55', minPassengers: 1, maxPassengers: 10, maxLuggage: 10,
    capacitySummaryAr: 'حتى 10 أفراد · حتى 10 حقائب',
  },
  luxury: {
    key: 'luxury', code: 'LUXURY', titleAr: 'لاكجري', titleEn: 'Luxury', fullLabelAr: 'Luxury — لاكجري',
    descriptionAr: 'فئة Mercedes-Benz S-Class 2026 السوداء؛ تُراجع ملاءمة السعة والسعر وفق تفاصيل الرحلة.',
    legacyVehicleCategoryId: 'mercedes-s-class', minPassengers: 1, maxPassengers: null, maxLuggage: null,
    capacitySummaryAr: 'السعة والسعر بعد مراجعة تفاصيل الرحلة',
  },
};

export const AIRPORT_TRANSFER_ADVANTAGES: string[] = [
  '45 دقيقة انتظار مجانية عند استقبال رحلات المطار.',
  '30 دقيقة انتظار مجانية للرحلات العادية.',
  'رسوم الطريق ودخول المطار مشمولة في السعر.',
  'لا توجد رسوم مسبقة عند الحجز.',
  'إمكانية التعديل أو الإلغاء وفق سياسة الحجز.',
  'رحلة خاصة وخصوصية كاملة دون مشاركة السيارة مع أي راكب آخر.',
  'حجز وتأكيد سريع عبر واتساب.',
];

export type DailyRentalPackageId = 'daily-rental-8h' | 'daily-rental-12h';

export interface DailyRentalPackage {
  id: DailyRentalPackageId;
  titleEn: string;
  titleAr: string;
  priceEgp: number;
  maxHours: number;
  maxKm: number;
  durationLabelAr: string;
  distanceLabelAr: string;
  scopeLabelAr: string;
  descriptionAr: string;
}

export const DAILY_RENTAL_HEADING_AR = 'يومك مليان مشاوير؟ اجمعها في باقة تأجير يومي داخل الإسكندرية';
export const DAILY_RENTAL_INTRO_AR =
  'بدل ما ترتب سيارة لكل مشوار، اجمع اجتماعاتك وتنقلاتك في باقة واحدة داخل الإسكندرية. اختر 8 أو 12 ساعة، وراجع السعر وحدود المسافة والاستخدام قبل إرسال الطلب.';

export const DAILY_RENTAL_PACKAGES: DailyRentalPackage[] = [
  {
    id: 'daily-rental-8h',
    titleEn: 'Daily Rental – 8 Hours',
    titleAr: '8 ساعات تجمع مشاوير يومك',
    priceEgp: 2800,
    maxHours: 8,
    maxKm: 120,
    durationLabelAr: 'حتى 8 ساعات',
    distanceLabelAr: 'حتى 120 كم',
    scopeLabelAr: 'داخل الإسكندرية',
    descriptionAr:
      'لو جدولك فيه أكثر من مشوار أو اجتماع، استخدم سيارة واحدة داخل الإسكندرية لمدة تصل إلى 8 ساعات ومسافة حتى 120 كم، بسعر الباقة المعلن قبل إرسال الطلب.',
  },
  {
    id: 'daily-rental-12h',
    titleEn: 'Daily Rental – 12 Hours',
    titleAr: '12 ساعة ليوم طويل من الالتزامات',
    priceEgp: 3600,
    maxHours: 12,
    maxKm: 150,
    durationLabelAr: 'حتى 12 ساعة',
    distanceLabelAr: 'حتى 150 كم',
    scopeLabelAr: 'داخل الإسكندرية',
    descriptionAr:
      'لما يكون يومك أطول ومشاويرك متعددة، تتيح لك الباقة استخدام السيارة حتى 12 ساعة ومسافة تصل إلى 150 كم داخل الإسكندرية، مع معرفة السعر وحدود الاستخدام قبل إرسال الطلب.',
  },
];

export function getDailyRentalPackage(packageId?: string | null): DailyRentalPackage {
  return (
    DAILY_RENTAL_PACKAGES.find((pkg) => pkg.id === packageId) ||
    DAILY_RENTAL_PACKAGES[0]
  );
}

/**
 * Internal operational fleet options used EXCLUSIVELY inside AdminDashboard.
 * Never exposed to customers during booking selection.
 */
export const INTERNAL_ASSIGNMENT_POOLS: Record<ServiceCategoryKey, string[]> = {
  sedan_comfort: [
    'Hyundai Elantra CN7 2026',
    'Toyota Corolla 2026',
    'Kia K4 2026',
  ],
  suv_premium: [
    'Soueast S07 Premium 2027',
    'Jetour X70 2027',
    'Hyundai Tucson 2026',
    'Kia Sportage 2026',
  ],
  mini_van: [
    'Mitsubishi Xpander 2026',
  ],
  mini_van_premium: [
    'Kia Carnival 2026',
  ],
  van: ['Toyota Hiace M55 2026'],
  luxury: ['Mercedes-Benz S-Class 2026'],

};

export interface JourneyLocationOption {
  id: string;
  labelAr: string;
  isAirport: boolean;
}

export const STANDARD_JOURNEY_LOCATIONS: JourneyLocationOption[] = [
  { id: 'alexandria', labelAr: 'الإسكندرية', isAirport: false },
  { id: 'borg-el-arab-airport', labelAr: 'مطار برج العرب الدولي', isAirport: true },
  { id: 'cairo-airport', labelAr: 'مطار القاهرة الدولي', isAirport: true },
  { id: 'sphinx-airport', labelAr: 'مطار سفنكس الدولي', isAirport: true },
];

export const OFFICIAL_ROUTE_PRICING: PricingRule[] = [
  {
    id: 'route-alex-borg',
    serviceId: 'borg-el-arab-airport',
    vehicleCategoryId: 'sedan-luxury',
    routeName: 'الإسكندرية ↔ مطار برج العرب الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    baseRate: 850,
    sedanPrice: 850,
    suvPrice: 1200,
    miniVanPrice: null,
    isActive: true,
    bidirectional: true,
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
  {
    id: 'route-alex-cairo',
    serviceId: 'cairo-airport',
    vehicleCategoryId: 'sedan-luxury',
    routeName: 'الإسكندرية ↔ مطار القاهرة الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    baseRate: 1850,
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    isActive: true,
    bidirectional: true,
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
  {
    id: 'route-alex-sphinx',
    serviceId: 'sphinx-airport',
    vehicleCategoryId: 'sedan-luxury',
    routeName: 'الإسكندرية ↔ مطار سفنكس الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار سفنكس الدولي',
    baseRate: 1850,
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    isActive: true,
    bidirectional: true,
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
];

const LOCATION_ALIAS_MAP: Array<{ canonical: string; patterns: string[] }> = [
  {
    canonical: 'alexandria',
    patterns: ['الإسكندرية', 'الاسكندرية', 'اسكندرية', 'إسكندرية', 'alexandria', 'alex'],
  },
  {
    canonical: 'borg-el-arab-airport',
    patterns: [
      'مطار برج العرب الدولي',
      'مطار برج العرب',
      'برج العرب',
      'borg el arab airport',
      'borg el arab international airport',
      'hbe',
    ],
  },
  {
    canonical: 'cairo-airport',
    patterns: [
      'مطار القاهرة الدولي',
      'مطار القاهرة',
      'cairo international airport',
      'cairo airport',
      'cai',
    ],
  },
  {
    canonical: 'sphinx-airport',
    patterns: [
      'مطار سفنكس الدولي',
      'مطار سفنكس',
      'سفنكس',
      'sphinx international airport',
      'sphinx airport',
      'spx',
    ],
  },
];

export function normalizeLocationKey(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  for (const entry of LOCATION_ALIAS_MAP) {
    if (entry.patterns.some((p) => p.toLowerCase() === cleaned)) {
      return entry.canonical;
    }
  }
  return cleaned;
}

export const QUOTE_REVIEW_MESSAGE_AR = 'السعر بعد مراجعة تفاصيل الرحلة';

export const VEHICLE_ALLOCATION_DISCLAIMER_AR =
  'الصورة التمثيلية لا تمثل تعهدًا بتخصيص السيارة نفسها للعميل، بل تمثل الفئة المخصصة فقط، وتحتفظ الشركة بحق تخصيص السيارة الفعلية المتاحة من الفئة نفسها عند تأكيد الحجز وتنفيذ الرحلة.';

export type MatrixVehicleId = 'soueast-s07' | 'mitsubishi-xpander' | 'toyota-hiace-m55' | 'kia-carnival' | 'mercedes-s-class';
export type RepresentativeVehicleId = MatrixVehicleId | 'hyundai-elantra-cn7' | 'kia-carnival';

export interface VehicleAllocationResult {
  passengersCount: number;
  luggageCount: number;
  matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  matrixVehicleId: MatrixVehicleId;
  representativeVehicleId: RepresentativeVehicleId;
  representativeModelNameAr: string;
  representativeModelNameEn: string;
  representativeColorAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)' | 'غير محدد';
  effectiveCategory: ServiceCategoryKey;
  allowedCategories: ServiceCategoryKey[];
  sedanEligible: boolean;
  sedanNeedsCapacityReview: boolean;
  premiumMiniVanEligible: boolean;
  selectedCategoryEligible: boolean;
  requiresCapacityReview: boolean;
  capacityExceededErrorAr: string | null;
  forcedMiniVan: boolean;
  forcedMiniVanByLuggage: boolean;
  forcedMiniVanByPassengers: boolean;
  exceedsStandardVehicles: boolean;
  requiresAdminVehicleReview: boolean;
  noticeAr: string | null;
  disclaimerAr: string;
}

const MATRIX_VEHICLE_META: Record<
  RepresentativeVehicleId,
  { nameAr: string; nameEn: string; colorAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)' | 'غير محدد' }
> = {
  'soueast-s07': { nameAr: 'سوايست S07 Premium 2027', nameEn: 'Soueast S07 Premium 2027', colorAr: 'أسود' },
  'mitsubishi-xpander': {
    nameAr: 'ميتسوبيشي إكسباندر 2026',
    nameEn: 'Mitsubishi Xpander 2026',
    colorAr: 'فيراني (رمادي معدني)',
  },
  'toyota-hiace-m55': {
    nameAr: 'تويوتا هاي إيس M55 2026',
    nameEn: 'Toyota Hiace M55 2026',
    colorAr: 'غير محدد',
  },
  'hyundai-elantra-cn7': {
    nameAr: 'هيونداي إلنترا CN7 2026',
    nameEn: 'Hyundai Elantra CN7 2026',
    colorAr: 'غير محدد',
  },
  'kia-carnival': {
    nameAr: 'كيا كارنيفال 2026',
    nameEn: 'Kia Carnival 2026',
    colorAr: 'غير محدد',
  },
  'mercedes-s-class': {
    nameAr: 'مرسيدس-بنز S-Class 2026',
    nameEn: 'Mercedes-Benz S-Class 2026',
    colorAr: 'أسود',
  },

};

/**
 * Capacity-led service recommendation:
 * - Sedan Comfort is automatically eligible for 1..3 passengers and 0..3 bags.
 * - Premium SUV supports up to 4 passengers and 4 bags; 4 bags do not force a Mini Van.
 * - More than 4 bags or 4 passengers requires a Mini Van recommendation, unless Premium Mini Van is explicitly selected within capacity.
 * - 5+ passengers require Mini Van. Four passengers move away from Sedan to Premium.
 * - Premium Mini Van remains selectable only within its approved 1..4 passenger / 0..5 bag capacity.
 * - Larger or exceptional loads remain subject to admin capacity review; the app never promises a specific vehicle model.
 */
export function allocateVehicleForTrip(params: {
  passengersCount: number;
  luggageCount: number;
  preferredCategory?: ServiceCategoryKey | null;
}): VehicleAllocationResult {
  const pax =
    Number.isInteger(params.passengersCount) && params.passengersCount >= 1
      ? params.passengersCount
      : 1;
  const bags =
    Number.isInteger(params.luggageCount) && params.luggageCount >= 0 ? params.luggageCount : 0;

  const sedanEligible = pax <= 3 && bags <= 3;
  const sedanNeedsCapacityReview = false;
  const suvPremiumEligible = (pax <= 3 && bags <= 4) || (pax <= 5 && bags <= 1);
  const miniVanEligible = (pax <= 3 && bags <= 5) || (pax <= 5 && bags <= 1);
  const premiumMiniVanEligible = miniVanEligible;
  const vanEligible = pax >= 1 && pax <= 10 && bags >= 0 && bags <= 10 && !miniVanEligible && !sedanEligible && !suvPremiumEligible;
  const opensMiniVanEvaluation = miniVanEligible && !sedanEligible;

  // Categories presented as selectable options to the customer:
  const allowedCategories: ServiceCategoryKey[] = [];
  if (sedanEligible || sedanNeedsCapacityReview) {
    allowedCategories.push('sedan_comfort');
  }
  if (suvPremiumEligible) {
    allowedCategories.push('suv_premium');
  }
  if (opensMiniVanEvaluation) {
    allowedCategories.push('mini_van');
  }
  if (premiumMiniVanEligible) {
    allowedCategories.push('mini_van_premium');
  }
  if (vanEligible || (params.preferredCategory === 'van' && pax <= 10 && bags <= 10)) allowedCategories.push('van');
  allowedCategories.push('luxury');

  // Default suggested category ONLY when no preferredCategory was chosen by the user.
  // Never silently convert an explicit preferredCategory into another category.
  let suggestedCategory: ServiceCategoryKey;
  if (sedanEligible) {
    suggestedCategory = 'sedan_comfort';
  } else if (sedanNeedsCapacityReview) {
    suggestedCategory = 'sedan_comfort';
  } else if (suvPremiumEligible) {
    suggestedCategory = 'suv_premium';
  } else if (vanEligible) {
    suggestedCategory = 'van';
  } else if (opensMiniVanEvaluation) {
    suggestedCategory = 'mini_van';
  } else {
    suggestedCategory = 'suv_premium';
  }

  const preferredCategory = params.preferredCategory ?? null;
  const validPreferredPremiumMiniVan =
    preferredCategory === 'mini_van_premium' && premiumMiniVanEligible;
  // A load above three bags must leave Sedan/SUV. Prefer Mini Van only
  // when its approved capacity matrix fits; otherwise use the full Van.
  const forcedByLuggage = bags > 3;
  const forcedByPassengers = pax > 5;
  const forcedMiniVanByLuggage = forcedByLuggage && miniVanEligible;
  const forcedMiniVanByPassengers = forcedByPassengers && miniVanEligible;
  const forcedMiniVan = forcedMiniVanByLuggage || forcedMiniVanByPassengers;

  // A previously selected narrow category must not survive a capacity change.
  // Four passengers can move from Sedan to Premium; larger groups move to Mini Van.
  const effectiveCategory: ServiceCategoryKey = preferredCategory === 'luxury'
    ? 'luxury'
    : forcedByLuggage || forcedByPassengers
      ? (miniVanEligible ? 'mini_van' : vanEligible ? 'van' : 'mini_van')
      : preferredCategory === 'van' && vanEligible
        ? 'van'
        : forcedMiniVan
          ? 'mini_van'
          : preferredCategory === 'sedan_comfort' && (pax > 3 || bags > 3)
            ? 'suv_premium'
            : preferredCategory === 'suv_premium' && !suvPremiumEligible
              ? (vanEligible ? 'van' : 'mini_van')
              : preferredCategory === 'mini_van' && !opensMiniVanEvaluation
                ? (vanEligible ? 'van' : 'suv_premium')
                : preferredCategory ?? suggestedCategory;

  let selectedCategoryEligible = true;
  let capacityExceededErrorAr: string | null = null;
  let requiresCapacityReview = false;

  if (effectiveCategory === 'sedan_comfort') {
    if (pax > 3) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr =
        'سعة فئة السيدان المريحة لا تتجاوز 3 أفراد؛ يرجى اختيار فئة أخرى مناسبة أو تعديل عدد الركاب.';
    } else if (bags > 3) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr =
        'عدد الحقائب يتجاوز سعة فئة السيدان المريحة (3 حقائب)؛ يرجى اختيار فئة أخرى مناسبة.';
    } else if (sedanNeedsCapacityReview) {
      selectedCategoryEligible = true;
      requiresCapacityReview = true;
    }
  } else if (effectiveCategory === 'mini_van_premium' || effectiveCategory === 'mini_van') {
    if (!miniVanEligible) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr = 'سعة هذه الفئة: حتى 3 أفراد مع 5 حقائب، أو حتى 5 أفراد مع حقيبة واحدة أو بدون.';
    } else {
      requiresCapacityReview = true;
    }
  } else if (effectiveCategory === 'van') {
    if (!vanEligible && !(pax <= 10 && bags <= 10)) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr = 'فئة Van متاحة حتى 10 أفراد و10 حقائب كحد أقصى.';
    }
  } else if (effectiveCategory === 'luxury') {
    requiresCapacityReview = true;
  } else if (effectiveCategory === 'suv_premium') {
    if (!suvPremiumEligible) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr = 'لا تتوافق تفاصيل الركاب والحقائب مع سعة سيارات SUV بريميوم المتاحة؛ يرجى مراجعة الفئة المناسبة.';
    }
  } else if (effectiveCategory === 'mini_van') {
    requiresCapacityReview = true;
  }

  if (effectiveCategory === 'mini_van' || effectiveCategory === 'mini_van_premium') requiresCapacityReview = true;

  let matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 5;
  let matrixVehicleId: MatrixVehicleId = 'soueast-s07';
  if (effectiveCategory === 'luxury') {
    matchedRuleNumber = 7;
    matrixVehicleId = 'mercedes-s-class';
  } else if (effectiveCategory === 'van' || pax > 5 || bags > 5) {
    matchedRuleNumber = 1;
    matrixVehicleId = 'toyota-hiace-m55';
  } else if (effectiveCategory === 'mini_van_premium') {
    matchedRuleNumber = 6;
    matrixVehicleId = 'kia-carnival';
  } else if (effectiveCategory === 'mini_van') {
    matchedRuleNumber = 4;
    matrixVehicleId = 'mitsubishi-xpander';
  } else {
    matchedRuleNumber = 5;
    matrixVehicleId = 'soueast-s07';
  }

  const representativeVehicleId: RepresentativeVehicleId =
    effectiveCategory === 'luxury'
      ? 'mercedes-s-class'
      : effectiveCategory === 'van'
        ? 'toyota-hiace-m55'
        : effectiveCategory === 'mini_van_premium'
      ? 'kia-carnival'
      : effectiveCategory === 'sedan_comfort'
        ? 'hyundai-elantra-cn7'
        : effectiveCategory === 'mini_van'
        ? 'mitsubishi-xpander'
        : 'soueast-s07';

  const meta = MATRIX_VEHICLE_META[representativeVehicleId];


  const exceedsStandardVehicles = !selectedCategoryEligible;

  let noticeAr: string | null = null;
  if (capacityExceededErrorAr) {
    noticeAr = capacityExceededErrorAr;
  } else if (effectiveCategory === 'sedan_comfort' && sedanNeedsCapacityReview) {
    noticeAr =
      'وجود 3 حقائب مع فئة السيدان المريحة يتجاوز الحد التلقائي (حقيبتان)؛ يدخل الطلب مراجعة السعة مع الإدارة دون تحويل تلقائي لفئة أخرى، ويمكنك اختيار فئة أوسع يدويًا.';
  } else if (effectiveCategory === 'van') {
    noticeAr = 'تفاصيل الحمولة تناسب فئة Van بسيارة Toyota Hiace M55 2026، بسعة حتى 10 أفراد و10 حقائب.';
  } else if (bags > 4) {
    noticeAr = 'تفاصيل السعة تتطلب مراجعة الإدارة قبل تحديد المركبة المناسبة.';
  } else if (effectiveCategory === 'mini_van' || effectiveCategory === 'mini_van_premium') {
    noticeAr = 'تم ترشيح فئة الميني فان وفق عدد الركاب والحقائب معًا، ويُراجع التخصيص والسعر قبل التأكيد.';
  } else if (preferredCategory === 'sedan_comfort' && pax === 4) {
    noticeAr =
      'عدد الركاب يتجاوز سعة السيدان؛ تم تحديث الترشيح تلقائيًا إلى فئة بريميوم.';
  }

  return {
    passengersCount: pax,
    luggageCount: bags,
    matchedRuleNumber,
    matrixVehicleId,
    representativeVehicleId,
    representativeModelNameAr: meta.nameAr,
    representativeModelNameEn: meta.nameEn,
    representativeColorAr: meta.colorAr,
    effectiveCategory,
    allowedCategories,
    sedanEligible,
    sedanNeedsCapacityReview,
    premiumMiniVanEligible,
    selectedCategoryEligible,
    requiresCapacityReview,
    capacityExceededErrorAr,
    forcedMiniVan,
    forcedMiniVanByLuggage,
    forcedMiniVanByPassengers,
    exceedsStandardVehicles,
    requiresAdminVehicleReview:
      requiresCapacityReview ||
      effectiveCategory === 'mini_van' ||
      effectiveCategory === 'mini_van_premium' ||
      effectiveCategory === 'luxury' ||
      !selectedCategoryEligible,
    noticeAr,
    disclaimerAr: VEHICLE_ALLOCATION_DISCLAIMER_AR,
  };
}

export function calculateRepresentativeVehicle(params: {
  passengersCount: number;
  luggageCount: number;
  preferredCategory?: ServiceCategoryKey | null;
}): VehicleAllocationResult;
export function calculateRepresentativeVehicle(
  passengersCount: number,
  luggageCount: number,
  preferredCategory?: ServiceCategoryKey | null
): VehicleAllocationResult;
export function calculateRepresentativeVehicle(
  paramsOrPassengers:
    | {
        passengersCount: number;
        luggageCount: number;
        preferredCategory?: ServiceCategoryKey | null;
      }
    | number,
  luggageCountArg?: number,
  preferredCategoryArg?: ServiceCategoryKey | null
): VehicleAllocationResult {
  if (typeof paramsOrPassengers === 'number') {
    return allocateVehicleForTrip({
      passengersCount: paramsOrPassengers,
      luggageCount: luggageCountArg ?? 0,
      preferredCategory: preferredCategoryArg ?? null,
    });
  }
  return allocateVehicleForTrip(paramsOrPassengers);
}

export interface CapacityEvaluationResult {
  allowedCategories: ServiceCategoryKey[];
  effectiveCategory: ServiceCategoryKey;
  allocation: VehicleAllocationResult;
  forcedMiniVanByLuggage: boolean;
  forcedMiniVanByPassengers: boolean;
  exceedsMaxCapacity: boolean;
  requiresCapacityReview: boolean;
  requiresAdminVehicleReview: boolean;
  noticeAr: string | null;
  categorySpecs: Record<
    ServiceCategoryKey,
    {
      allowed: boolean;
      disabledReasonAr: string | null;
      maxPassengers: number | null;
      maxLuggage: number | null;
      capacitySummaryAr: string;
    }
  >;
}

export function getAllowedCategoriesForPassengers(
  passengersCount: number,
  luggageCount: number = 0
): ServiceCategoryKey[] {
  if (!Number.isInteger(passengersCount) || passengersCount < 1) {
    return [];
  }
  const bags = Number.isInteger(luggageCount) && luggageCount >= 0 ? luggageCount : 0;
  return allocateVehicleForTrip({ passengersCount, luggageCount: bags }).allowedCategories;
}

export function getDefaultCategoryForPassengers(
  passengersCount: number,
  luggageCount: number = 0
): ServiceCategoryKey | null {
  if (!Number.isInteger(passengersCount) || passengersCount < 1) {
    return null;
  }
  const bags = Number.isInteger(luggageCount) && luggageCount >= 0 ? luggageCount : 0;
  return allocateVehicleForTrip({ passengersCount, luggageCount: bags }).effectiveCategory;
}

export function evaluateVehicleCapacity(params: {
  passengersCount: number;
  luggageCount: number;
  preferredCategory?: ServiceCategoryKey | null;
}): CapacityEvaluationResult {
  const allocation = allocateVehicleForTrip(params);
  const pax = allocation.passengersCount;
  const bags = allocation.luggageCount;

  const sedanDisabledReason =
    pax > 3
      ? 'سعة السيدان المريحة لا تتجاوز 3 أفراد.'
      : bags > 3
        ? 'سعة السيدان المريحة لا تتجاوز 3 حقائب.'
        : null;

  const miniVanDisabledReason =
    allocation.allowedCategories.includes('mini_van')
      ? null
      : 'تُتاح عند توافق الحمولة مع سعة Xpander: حتى 3 أفراد مع 5 حقائب، أو حتى 5 أفراد مع حقيبة واحدة أو بدون.';

  const miniVanPremiumDisabledReason =
    allocation.allowedCategories.includes('mini_van_premium')
      ? null
      : 'سعة الفئة حتى 3 أفراد مع 5 حقائب، أو حتى 5 أفراد مع حقيبة واحدة أو بدون.';

  return {
    allowedCategories: allocation.allowedCategories,
    effectiveCategory: allocation.effectiveCategory,
    allocation,
    forcedMiniVanByLuggage: allocation.forcedMiniVanByLuggage,
    forcedMiniVanByPassengers: allocation.forcedMiniVanByPassengers,
    exceedsMaxCapacity: allocation.exceedsStandardVehicles,
    requiresCapacityReview: allocation.requiresCapacityReview,
    requiresAdminVehicleReview: allocation.requiresAdminVehicleReview,
    noticeAr: allocation.noticeAr,
    categorySpecs: {
      sedan_comfort: {
        allowed: allocation.allowedCategories.includes('sedan_comfort'),
        disabledReasonAr: sedanDisabledReason,
        maxPassengers: 3,
        maxLuggage: 3,
        capacitySummaryAr: SERVICE_CATEGORIES.sedan_comfort.capacitySummaryAr,
      },
      suv_premium: {
        allowed: allocation.allowedCategories.includes('suv_premium'),
        disabledReasonAr: allocation.allowedCategories.includes('suv_premium') ? null : 'تُراجع ملاءمة السعة وفق السيارة المتاحة وعدد الركاب والحقائب.',
        maxPassengers: null,
        maxLuggage: null,
        capacitySummaryAr: SERVICE_CATEGORIES.suv_premium.capacitySummaryAr,
      },
      mini_van: {
        allowed: allocation.allowedCategories.includes('mini_van'),
        disabledReasonAr: miniVanDisabledReason,
        maxPassengers: null,
        maxLuggage: null,
        capacitySummaryAr: SERVICE_CATEGORIES.mini_van.capacitySummaryAr,
      },
      mini_van_premium: {
        allowed: allocation.allowedCategories.includes('mini_van_premium'),
        disabledReasonAr: miniVanPremiumDisabledReason,
        maxPassengers: 5,
        maxLuggage: 5,
        capacitySummaryAr: SERVICE_CATEGORIES.mini_van_premium.capacitySummaryAr,
      },
      van: {
        allowed: allocation.allowedCategories.includes('van'),
        disabledReasonAr: pax > 10 || bags > 10 ? 'الحد الأقصى لفئة Van هو 10 أفراد و10 حقائب.' : null,
        maxPassengers: 10,
        maxLuggage: 10,
        capacitySummaryAr: SERVICE_CATEGORIES.van.capacitySummaryAr,
      },
      luxury: {
        allowed: true,
        disabledReasonAr: null,
        maxPassengers: null,
        maxLuggage: null,
        capacitySummaryAr: SERVICE_CATEGORIES.luxury.capacitySummaryAr,
      },
    },
  };
}

export function extractStructuredRouteRules(rules: PricingRule[]): PricingRule[] {
  const structured = rules.filter(
    (r) => Boolean(r.origin?.trim() && r.destination?.trim())
  );
  if (structured.length === 0) {
    return OFFICIAL_ROUTE_PRICING;
  }
  return structured;
}

export interface TripQuoteResult {
  valid: boolean;
  requiresSpecialArrangement: boolean;
  requiresCustomQuote: boolean;
  quoteReason?:
    | 'minivan_unconfigured'
    | 'minivan_premium_unconfigured'
    | 'van_unconfigured'
    | 'luxury_unconfigured'
    | 'capacity_review'
    | 'unlisted_route'
    | 'invalid_passengers'
    | 'same_location'
    | 'category_mismatch'
    | 'missing_route';
  fixedPrice: number | null;
  matchedRuleId?: string;
  matchedRouteName?: string;
  messageAr?: string;
}

export function calculateTripQuote(params: {
  origin: string;
  destination: string;
  passengersCount: number;
  luggageCount?: number;
  serviceCategory: ServiceCategoryKey | null;
  pricingRules: PricingRule[];
}): TripQuoteResult {
  const {
    origin,
    destination,
    passengersCount,
    luggageCount = 0,
    serviceCategory,
    pricingRules,
  } = params;

  const bags = Number.isInteger(luggageCount) && luggageCount >= 0 ? luggageCount : 0;

  if (!Number.isInteger(passengersCount) || passengersCount < 1) {
    return {
      valid: false,
      requiresSpecialArrangement: false,
      requiresCustomQuote: false,
      quoteReason: 'invalid_passengers',
      fixedPrice: null,
      messageAr: 'يرجى إدخال عدد ركاب صحيح (1 فأكثر).',
    };
  }

  const allocation = allocateVehicleForTrip({
    passengersCount,
    luggageCount: bags,
    preferredCategory: serviceCategory,
  });

  if (!allocation.selectedCategoryEligible) {
    return {
      valid: false,
      requiresSpecialArrangement: true,
      requiresCustomQuote: true,
      quoteReason: 'category_mismatch',
      fixedPrice: null,
      messageAr:
        allocation.capacityExceededErrorAr ||
        'يرجى اختيار فئة الخدمة المتوافقة مع عدد الركاب والأمتعة.',
    };
  }

  const originKey = normalizeLocationKey(origin);
  const destKey = normalizeLocationKey(destination);

  if (!originKey || !destKey) {
    return {
      valid: false,
      requiresSpecialArrangement: false,
      requiresCustomQuote: true,
      quoteReason: 'missing_route',
      fixedPrice: null,
      messageAr: QUOTE_REVIEW_MESSAGE_AR,
    };
  }

  if (originKey === destKey) {
    return {
      valid: false,
      requiresSpecialArrangement: false,
      requiresCustomQuote: false,
      quoteReason: 'same_location',
      fixedPrice: null,
      messageAr: 'لا يمكن أن تكون نقطة التحرك والوجهة متطابقتين.',
    };
  }

  const resolvedCategory = serviceCategory ?? allocation.effectiveCategory;

  // Capacity review gate:
  // - Sedan Comfort with 3 bags -> does not auto-confirm fixed price; enters capacity review
  // - Loads requiring admin capacity review (e.g., > 4 bags or > 4 passengers) -> enters review
  if (
    (resolvedCategory === 'sedan_comfort' && allocation.sedanNeedsCapacityReview) ||
    (resolvedCategory === 'suv_premium' && allocation.requiresCapacityReview)
  ) {
    return {
      valid: true,
      requiresSpecialArrangement: true,
      requiresCustomQuote: true,
      quoteReason: 'capacity_review',
      fixedPrice: null,
      messageAr: CAPACITY_REVIEW_QUOTE_MESSAGE_AR,
    };
  }

  const activeRules = extractStructuredRouteRules(pricingRules).filter(
    (r) => r.isActive !== false
  );

  const matchedRule = activeRules.find((r) => {
    const rOrigin = normalizeLocationKey(r.origin || '');
    const rDest = normalizeLocationKey(r.destination || '');
    if (!rOrigin || !rDest || !originKey || !destKey) return false;
    const direct = rOrigin === originKey && rDest === destKey;
    const reverse = r.bidirectional !== false && rOrigin === destKey && rDest === originKey;
    return direct || reverse;
  });

  if (!matchedRule) {
    return {
      valid: true,
      requiresSpecialArrangement: false,
      requiresCustomQuote: true,
      quoteReason: 'unlisted_route',
      fixedPrice: null,
      messageAr: QUOTE_REVIEW_MESSAGE_AR,
    };
  }

  let priceForCategory: number | null = null;
  if (resolvedCategory === 'sedan_comfort') {
    priceForCategory =
      typeof matchedRule.sedanPrice === 'number' && matchedRule.sedanPrice > 0
        ? matchedRule.sedanPrice
        : null;
  } else if (resolvedCategory === 'suv_premium') {
    priceForCategory =
      typeof matchedRule.suvPrice === 'number' && matchedRule.suvPrice > 0
        ? matchedRule.suvPrice
        : null;
  } else if (resolvedCategory === 'mini_van') {
    priceForCategory =
      typeof matchedRule.miniVanPrice === 'number' && matchedRule.miniVanPrice > 0
        ? matchedRule.miniVanPrice
        : null;
  } else if (resolvedCategory === 'mini_van_premium') {
    priceForCategory =
      typeof matchedRule.miniVanPremiumPrice === 'number' && matchedRule.miniVanPremiumPrice > 0
        ? matchedRule.miniVanPremiumPrice
        : null;
  } else if (resolvedCategory === 'van') {
    priceForCategory = typeof matchedRule.vanPrice === 'number' && matchedRule.vanPrice > 0 ? matchedRule.vanPrice : null;
  } else if (resolvedCategory === 'luxury') {
    priceForCategory = typeof matchedRule.luxuryPrice === 'number' && matchedRule.luxuryPrice > 0 ? matchedRule.luxuryPrice : null;
  }

  if (priceForCategory === null) {
    return {
      valid: true,
      requiresSpecialArrangement: false,
      requiresCustomQuote: true,
      quoteReason:
        resolvedCategory === 'mini_van_premium'
          ? 'minivan_premium_unconfigured'
          : resolvedCategory === 'mini_van'
            ? 'minivan_unconfigured'
            : resolvedCategory === 'van'
              ? 'van_unconfigured'
              : resolvedCategory === 'luxury'
                ? 'luxury_unconfigured'
                : 'unlisted_route',
      fixedPrice: null,
      matchedRuleId: matchedRule.id,
      matchedRouteName: matchedRule.routeName,
      messageAr: QUOTE_REVIEW_MESSAGE_AR,
    };
  }

  return {
    valid: true,
    requiresSpecialArrangement: false,
    requiresCustomQuote: false,
    fixedPrice: priceForCategory,
    matchedRuleId: matchedRule.id,
    matchedRouteName: matchedRule.routeName,
  };
}

export function buildWhatsAppBookingMessage(params: {
  customerName: string;
  customerPhone: string;
  origin: string;
  destination: string;
  date: string;
  time: string;
  passengersCount: number;
  luggageCount: number;
  serviceCategoryLabel: string;
  priceLabel: string;
  assignedVehicleModel?: string;
}): string {
  const lines = [
    'طلب حجز رحلة انتقال جديدة',
    '',
    `الاسم: ${params.customerName || 'غير محدد'}`,
    `رقم التواصل: ${params.customerPhone || 'غير محدد'}`,
    '',
    `من: ${params.origin || 'غير محدد'}`,
    `إلى: ${params.destination || 'غير محدد'}`,
    '',
    `التاريخ: ${params.date || 'غير محدد'}`,
    `الوقت: ${params.time || 'غير محدد'}`,
    '',
    `عدد الركاب: ${params.passengersCount}`,
    `عدد الحقائب: ${params.luggageCount}`,
    '',
    `فئة الخدمة: ${params.serviceCategoryLabel}`,
    '',
    `قيمة الرحلة: ${params.priceLabel}`,
  ];

  if (params.assignedVehicleModel) {
    lines.push('', `السيارة المخصصة: ${params.assignedVehicleModel}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppBookingUrl(params: Parameters<typeof buildWhatsAppBookingMessage>[0]): string {
  const message = buildWhatsAppBookingMessage(params);
  return `${OFFICIAL_WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}

export function buildDailyRentalWhatsAppMessage(params: {
  customerName: string;
  customerPhone: string;
  pkg: DailyRentalPackage;
  usageDate: string;
  startTime: string;
  passengersCount?: number;
  notes?: string;
}): string {
  const lines = [
    'طلب حجز خدمة التأجير اليومي داخل الإسكندرية',
    '',
    `الاسم: ${params.customerName || 'غير محدد'}`,
    `رقم التواصل: ${params.customerPhone || 'غير محدد'}`,
    '',
    `الباقة: ${params.pkg.titleEn} (${params.pkg.titleAr})`,
    `سعر الباقة: ${params.pkg.priceEgp.toLocaleString('en-US')} جنيه مصري`,
    `مدة الاستخدام: ${params.pkg.durationLabelAr}`,
    `المسافة المسموحة: ${params.pkg.distanceLabelAr}`,
    `نطاق الخدمة: ${params.pkg.scopeLabelAr}`,
    ...(params.passengersCount ? [`عدد الركاب: ${params.passengersCount}`] : []),
    '',
    `تاريخ الاستخدام: ${params.usageDate || 'غير محدد'}`,
    `وقت البدء: ${params.startTime || 'غير محدد'}`,
  ];

  if (params.notes?.trim()) {
    lines.push('', `ملاحظات: ${params.notes.trim()}`);
  }

  return lines.join('\n');
}

export function buildDailyRentalWhatsAppUrl(
  params: Parameters<typeof buildDailyRentalWhatsAppMessage>[0]
): string {
  const message = buildDailyRentalWhatsAppMessage(params);
  return `${OFFICIAL_WHATSAPP_BASE_URL}?text=${encodeURIComponent(message)}`;
}
