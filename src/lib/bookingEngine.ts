import { PricingRule, ServiceCategoryKey } from '../types';

export const OFFICIAL_WHATSAPP_NUMBER = '+201000053774';
export const OFFICIAL_WHATSAPP_BASE_URL = 'https://wa.me/201000053774';
export const OFFICIAL_TEL_HREF = 'tel:+201000053774';

export const UNLISTED_ROUTE_QUOTE_MESSAGE_AR = 'يرجى التواصل معنا للحصول على عرض سعر خاص';
export const CAPACITY_REVIEW_QUOTE_MESSAGE_AR = 'السعر بعد مراجعة السعة وتفاصيل الرحلة';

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
      'مساحة أوسع لرحلاتك الخاصة مقارنة بفئة السيدان، مع مراجعة السعة والتخصيص الفعلي وفق تفاصيل الركاب والحقائب.',
    legacyVehicleCategoryId: 'vip-suv',
    minPassengers: 1,
    maxPassengers: null,
    maxLuggage: null,
    capacitySummaryAr: 'حتى 3 أفراد و4 حقائب أو 5 أفراد بحقيبة واحدة',
  },
  mini_van: {
    key: 'mini_van',
    code: 'MINI VAN',
    titleAr: 'ميني فان',
    titleEn: 'Mini Van',
    fullLabelAr: 'MINI VAN — ميني فان',
    descriptionAr:
      'فئة ميني فان بسعة حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب؛ التركيبات الأخرى تخضع لمراجعة الإدارة.',
    legacyVehicleCategoryId: 'family-van',
    minPassengers: 1,
    maxPassengers: null,
    maxLuggage: null,
    capacitySummaryAr: 'حتى 3 أفراد و5 حقائب أو 5 أفراد بحقيبة واحدة',
  },
  van: { key: 'van', code: 'VAN', titleAr: 'فان', titleEn: 'Van', fullLabelAr: 'Van — فان', descriptionAr: 'انتقال خاص للمجموعات الكبيرة بسيارة تويوتا هاي إيس M55؛ السعة المعتمدة حتى 10 أفراد و10 حقائب، والسعر بعد مراجعة الرحلة.', legacyVehicleCategoryId: 'tourism-van', minPassengers: 1, maxPassengers: 10, maxLuggage: 10, capacitySummaryAr: 'حتى 10 أفراد · حتى 10 حقائب' },
  luxury: { key: 'luxury', code: 'LUXURY', titleAr: 'لاكجيري', titleEn: 'Luxury', fullLabelAr: 'Luxury — لاكجيري', descriptionAr: 'فئة تنفيذية مستقلة ترتبط تشغيليًا بمرسيدس S-Class 2026 السوداء؛ السعة والسعر بعد مراجعة تفاصيل الرحلة.', legacyVehicleCategoryId: 'luxury-sedan', minPassengers: 1, maxPassengers: null, maxLuggage: null, capacitySummaryAr: 'السعة تُراجع وفق تفاصيل الرحلة' },
  mini_van_premium: {
    key: 'mini_van_premium',
    code: 'PREMIUM MINI VAN',
    titleAr: 'ميني فان بريميوم',
    titleEn: 'Premium Mini Van',
    fullLabelAr: 'Premium Mini Van — ميني فان بريميوم',
    descriptionAr:
      'فئة ضيافة مستقلة بسعة حتى 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب؛ السعر بعد مراجعة تفاصيل الرحلة.',
    legacyVehicleCategoryId: 'premium-minivan',
    minPassengers: 1,
    maxPassengers: null,
    maxLuggage: null,
    capacitySummaryAr: '3 أفراد و5 حقائب أو 5 أفراد بحمولة خفيفة',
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
    'Soueast S07 2027',
    'Jetour X70',
    'Hyundai Tucson 2026',
    'Kia Sportage 2026',
  ],
  mini_van: [
    'Mitsubishi Xpander 2026',
  ],
  mini_van_premium: ['Kia Carnival 2026'],
  van: ['Toyota Hiace M55'],
  luxury: ['Mercedes-Benz S-Class 2026 — أسود'],
};

/**
 * Returns only verified internal fleet models compatible with the booking's
 * approved passenger/luggage combination. Unlisted combinations intentionally
 * return no suggested model and must be reviewed by operations.
 */
export function getInternalAssignmentOptions(
  category: ServiceCategoryKey,
  passengersCount: number,
  luggageCount: number
): string[] {
  const pax = Number.isInteger(passengersCount) && passengersCount >= 1 ? passengersCount : 0;
  const bags = Number.isInteger(luggageCount) && luggageCount >= 0 ? luggageCount : 0;
  const pool = INTERNAL_ASSIGNMENT_POOLS[category] || [];

  // Luxury capacity is not approved yet; never suggest an assignment until operations verifies it.
  if (category === 'luxury') return [];
  if (category === 'sedan_comfort') return pax <= 3 && bags <= 3 ? [...pool] : [];
  if (category === 'suv_premium') {
    if (pax <= 3 && bags <= 3) return [...pool];
    if ((pax <= 3 && bags === 4) || (pax === 5 && bags <= 1)) {
      return pool.filter((name) => name.startsWith('Soueast S07') || name === 'Jetour X70');
    }
    return [];
  }
  if (category === 'mini_van' || category === 'mini_van_premium') {
    return (pax <= 3 && bags <= 5) || (pax === 5 && bags <= 1) ? [...pool] : [];
  }
  if (category === 'van') return pax === 10 && bags <= 10 ? [...pool] : [];
  return [];
}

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

export type MatrixVehicleId = 'soueast-s07' | 'mitsubishi-xpander' | 'toyota-hiace-m55';
export type RepresentativeVehicleId = MatrixVehicleId | 'hyundai-elantra-cn7' | 'kia-carnival' | 'mercedes-s-class';

export interface VehicleAllocationResult {
  passengersCount: number;
  luggageCount: number;
  matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6;
  matrixVehicleId: MatrixVehicleId;
  representativeVehicleId: RepresentativeVehicleId;
  representativeModelNameAr: string;
  representativeModelNameEn: string;
  representativeColorAr: string;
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
  { nameAr: string; nameEn: string; colorAr: string }
> = {
  'soueast-s07': { nameAr: 'فئة بريميوم', nameEn: 'Premium', colorAr: 'حسب السيارة المتاحة' },
  'mitsubishi-xpander': {
    nameAr: 'فئة ميني فان',
    nameEn: 'Mitsubishi Xpander 2026',
    colorAr: 'فيراني (رمادي معدني)',
  },
  'toyota-hiace-m55': {
    nameAr: 'فئة فان',
    nameEn: 'Van',
    colorAr: 'غير محدد',
  },
  'hyundai-elantra-cn7': {
    nameAr: 'فئة سيدان مريحة',
    nameEn: 'Comfort Sedan',
    colorAr: 'غير محدد',
  },
  'mercedes-s-class': { nameAr: 'مرسيدس S-Class 2026', nameEn: 'Mercedes-Benz S-Class 2026', colorAr: 'أسود' },
  'kia-carnival': {
    nameAr: 'فئة ميني فان بريميوم',
    nameEn: 'Premium Mini Van',
    colorAr: 'غير محدد',
  },
};

/**
 * Capacity-led service recommendation:
 * - Sedan Comfort: up to 3 people and 3 bags.
 * - Premium: up to 3 people / 4 bags, or 5 people / 1 bag or less.
 * - Mini Van and Premium Mini Van: up to 3 people / 5 bags, or 5 people / 1 bag or less.
 * - Van: approved maximum 10 people / 10 bags; other combinations require manual review.
 * - Luxury: always requires capacity, availability and price review.
 * - Unlisted combinations never receive an invented capacity approval or fixed fare.
 */
export function allocateVehicleForTrip(params: {
  passengersCount: number;
  luggageCount: number;
  preferredCategory?: ServiceCategoryKey | null;
}): VehicleAllocationResult {
  const pax = Number.isInteger(params.passengersCount) && params.passengersCount >= 1 ? params.passengersCount : 1;
  const bags = Number.isInteger(params.luggageCount) && params.luggageCount >= 0 ? params.luggageCount : 0;

  // Approved capacity combinations from the owner's latest fleet matrix.
  const sedanEligible = pax <= 3 && bags <= 3;
  const sedanNeedsCapacityReview = false;
  const premiumApproved = (pax <= 3 && bags <= 4) || (pax === 5 && bags <= 1);
  const miniVanApproved = (pax <= 3 && bags <= 5) || (pax === 5 && bags <= 1);
  const vanApproved = pax === 10 && bags <= 10;
  const premiumMiniVanEligible = miniVanApproved;

  const allowedCategories: ServiceCategoryKey[] = [];
  if (sedanEligible) allowedCategories.push('sedan_comfort');
  if (premiumApproved || pax === 4) allowedCategories.push('suv_premium');
  if (miniVanApproved || pax === 4 || pax === 5) allowedCategories.push('mini_van');
  if (premiumMiniVanEligible) allowedCategories.push('mini_van_premium');
  if ((pax >= 6 && pax <= 10) || bags > 5 || vanApproved) allowedCategories.push('van');
  allowedCategories.push('luxury');

  let suggestedCategory: ServiceCategoryKey;
  if (sedanEligible) suggestedCategory = 'sedan_comfort';
  else if (pax === 10 && bags <= 10) suggestedCategory = 'van';
  else if (pax === 5 && bags <= 1) suggestedCategory = 'mini_van';
  else if (premiumApproved) suggestedCategory = 'suv_premium';
  else if (pax >= 6 || bags > 5) suggestedCategory = 'van';
  else if (miniVanApproved) suggestedCategory = 'mini_van';
  else if (pax === 5) suggestedCategory = 'mini_van';
  else if (pax >= 4) suggestedCategory = 'suv_premium';
  else if (bags <= 4) suggestedCategory = 'suv_premium';
  else suggestedCategory = 'mini_van';

  const preferredCategory = params.preferredCategory ?? null;
  const preferredLuxury = preferredCategory === 'luxury';
  const preferredVan = preferredCategory === 'van';
  const preferredPremiumMiniVan = preferredCategory === 'mini_van_premium';
  const preferredMiniVan = preferredCategory === 'mini_van';
  const preferredPremium = preferredCategory === 'suv_premium';
  const preferredSedan = preferredCategory === 'sedan_comfort';

  // Keep a selected category only if it is the appropriate category for the
  // known capacity matrix. Unlisted combinations stay quote/review states.
  let effectiveCategory: ServiceCategoryKey = preferredLuxury
    ? 'luxury'
    : preferredVan
      ? 'van'
      : preferredPremiumMiniVan
        ? 'mini_van_premium'
        : preferredMiniVan
          ? 'mini_van'
          : preferredPremium
            ? 'suv_premium'
            : preferredSedan && !sedanEligible
              ? suggestedCategory
              : preferredCategory ?? suggestedCategory;

  const forcedMiniVan = effectiveCategory === 'mini_van' && !preferredMiniVan && !preferredPremiumMiniVan;
  const forcedMiniVanByLuggage = forcedMiniVan && bags > 3;
  const forcedMiniVanByPassengers = forcedMiniVan && pax > 3;

  let selectedCategoryEligible = true;
  let requiresCapacityReview = false;
  let capacityExceededErrorAr: string | null = null;

  if (effectiveCategory === 'sedan_comfort') {
    if (!sedanEligible) {
      selectedCategoryEligible = false;
      requiresCapacityReview = true;
      capacityExceededErrorAr = 'فئة السيدان تستوعب حتى 3 أفراد و3 حقائب؛ يرجى تعديل التفاصيل أو اختيار فئة أخرى.';
    }
  } else if (effectiveCategory === 'suv_premium') {
    requiresCapacityReview = !premiumApproved;
  } else if (effectiveCategory === 'mini_van' || effectiveCategory === 'mini_van_premium') {
    requiresCapacityReview = !miniVanApproved;
  } else if (effectiveCategory === 'van') {
    requiresCapacityReview = !vanApproved;
    if (pax > 10 || bags > 10) {
      selectedCategoryEligible = false;
      capacityExceededErrorAr = 'السعة التشغيلية القصوى لفئة الفان هي 10 أفراد و10 حقائب؛ يرجى مراجعة الإدارة للحالات الاستثنائية.';
    }
  } else if (effectiveCategory === 'luxury') {
    requiresCapacityReview = true;
  }

  // Unlisted capacity combinations are never auto-confirmed. They remain
  // requestable for manual review rather than being assigned an invented fit.
  const requiresAdminVehicleReview = requiresCapacityReview || !selectedCategoryEligible ||
    effectiveCategory === 'mini_van' || effectiveCategory === 'mini_van_premium' ||
    effectiveCategory === 'van' || effectiveCategory === 'luxury';

  let matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6 = 6;
  let matrixVehicleId: MatrixVehicleId = 'soueast-s07';
  if (effectiveCategory === 'van') {
    matchedRuleNumber = 1; matrixVehicleId = 'toyota-hiace-m55';
  } else if (effectiveCategory === 'mini_van' || effectiveCategory === 'mini_van_premium') {
    matchedRuleNumber = 4; matrixVehicleId = 'mitsubishi-xpander';
  } else if (effectiveCategory === 'luxury') {
    matchedRuleNumber = 6; matrixVehicleId = 'soueast-s07';
  } else if (effectiveCategory === 'sedan_comfort') {
    matchedRuleNumber = 5; matrixVehicleId = 'soueast-s07';
  } else {
    matchedRuleNumber = 2; matrixVehicleId = 'soueast-s07';
  }

  // Representative images illustrate service classes only; they do not
  // promise the customer a particular model or unconfirmed paint colour.
  const representativeVehicleId: RepresentativeVehicleId =
    effectiveCategory === 'luxury' ? 'mercedes-s-class'
      : effectiveCategory === 'van' ? 'toyota-hiace-m55'
      : effectiveCategory === 'mini_van_premium' ? 'kia-carnival'
      : effectiveCategory === 'sedan_comfort' ? 'hyundai-elantra-cn7'
      : effectiveCategory === 'mini_van' ? 'mitsubishi-xpander'
      : 'soueast-s07';

  const meta = MATRIX_VEHICLE_META[representativeVehicleId];
  let noticeAr: string | null = null;
  if (capacityExceededErrorAr) noticeAr = capacityExceededErrorAr;
  else if (effectiveCategory === 'luxury') noticeAr = 'طلب لاكجيري يخضع لمراجعة السعة والتوافر وتحديد السعر قبل التأكيد.';
  else if (requiresCapacityReview) noticeAr = 'تركيبة الركاب والحقائب تحتاج مراجعة السعة والتخصيص والسعر قبل تأكيد الحجز.';
  else if (effectiveCategory === 'van') noticeAr = 'فئة الفان مخصصة للمجموعات الكبيرة؛ يؤكد المكتب تفاصيل التنفيذ قبل الحجز.';

  return {
    passengersCount: pax, luggageCount: bags, matchedRuleNumber, matrixVehicleId,
    representativeVehicleId, representativeModelNameAr: meta.nameAr,
    representativeModelNameEn: meta.nameEn, representativeColorAr: meta.colorAr,
    effectiveCategory, allowedCategories, sedanEligible, sedanNeedsCapacityReview,
    premiumMiniVanEligible, selectedCategoryEligible, requiresCapacityReview,
    capacityExceededErrorAr, forcedMiniVan, forcedMiniVanByLuggage,
    forcedMiniVanByPassengers, exceedsStandardVehicles: requiresCapacityReview || !selectedCategoryEligible,
    requiresAdminVehicleReview, noticeAr, disclaimerAr: VEHICLE_ALLOCATION_DISCLAIMER_AR,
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
      : 'تظهر وفق السعة المعتمدة أو عند الحاجة لمراجعة الإدارة.';

  const miniVanPremiumDisabledReason =
    allocation.allowedCategories.includes('mini_van_premium')
      ? null
      : 'السعة المعتمدة: 3 أفراد و5 حقائب، أو 5 أفراد بحقيبة واحدة أو دون حقائب. التركيبات الأخرى تحتاج مراجعة الإدارة.';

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
        disabledReasonAr: null,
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
      van: { allowed: allocation.allowedCategories.includes('van'), disabledReasonAr: allocation.allowedCategories.includes('van') ? null : 'تظهر وفق السعة المعتمدة أو بعد مراجعة الإدارة.', maxPassengers: 10, maxLuggage: 10, capacitySummaryAr: SERVICE_CATEGORIES.van.capacitySummaryAr },
      luxury: { allowed: allocation.allowedCategories.includes('luxury'), disabledReasonAr: null, maxPassengers: null, maxLuggage: null, capacitySummaryAr: SERVICE_CATEGORIES.luxury.capacitySummaryAr },
      mini_van_premium: {
        allowed: allocation.allowedCategories.includes('mini_van_premium'),
        disabledReasonAr: miniVanPremiumDisabledReason,
        maxPassengers: null,
        maxLuggage: null,
        capacitySummaryAr: SERVICE_CATEGORIES.mini_van_premium.capacitySummaryAr,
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
  // - Sedan Comfort is approved up to 3 people and 3 bags.
  // - Premium, Mini Van and Premium Mini Van use their explicit approved combinations.
  // - Van and Luxury always require a manual price / operational review.
  // - Any unlisted passenger / luggage combination remains a quote request.
  if (allocation.requiresCapacityReview || resolvedCategory === 'luxury' || resolvedCategory === 'van') {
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
