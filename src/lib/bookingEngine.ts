import { PricingRule, ServiceCategoryKey } from '../types';
import { AIRPORT_ROUTE_FARES, BOOKING_TIMING_MINUTES, DAILY_RENTAL_FARES } from '../../shared/pricing-fares.js';
import { cairoDateInputValue, cairoWallClockToEpoch } from './cairoTime';

export {
  COMPANY_WHATSAPP_NUMBER as OFFICIAL_WHATSAPP_NUMBER,
  COMPANY_WHATSAPP_URL as OFFICIAL_WHATSAPP_BASE_URL,
  COMPANY_TEL_HREF as OFFICIAL_TEL_HREF,
} from './companyContact';
import { COMPANY_WHATSAPP_URL as OFFICIAL_WHATSAPP_BASE_URL } from './companyContact';
import { formatEgp } from './currency';

export const UNLISTED_ROUTE_QUOTE_MESSAGE_AR = 'يرجى التواصل معنا للحصول على عرض سعر خاص';

/** Additional itinerary stops invalidate a direct-route tariff and require manual review. */
export function hasAdditionalJourneyStops(stops: string[] | undefined): boolean {
  return Array.isArray(stops) && stops.some((stop) => typeof stop === 'string' && stop.trim().length > 0);
}

/**
 * Returns a date-input value in the user's local timezone.
 * Avoids UTC date shifts around midnight in regions ahead of UTC.
 */
export function isValidDateInput(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isValidTimeInput(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}


/** Booking notice and return-gap rules are expressed in minutes; the figures live in shared/pricing-fares.js. */
export const MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES = BOOKING_TIMING_MINUTES.standardNotice;
export const MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES = BOOKING_TIMING_MINUTES.airportNotice;
export const MINIMUM_RETURN_DEPARTURE_GAP_MINUTES = BOOKING_TIMING_MINUTES.returnGap;

const EGYPTIAN_AIRPORT_KEYS = new Set([
  'borg-el-arab-airport',
  'cairo-airport',
  'sphinx-airport',
  'el-alamein-airport',
]);

/** Recognizes canonical airport names, IATA codes, and common Arabic/English variants. */
export function isAirportLocation(location: string): boolean {
  const value = typeof location === 'string' ? location.trim() : '';
  if (!value) return false;
  return EGYPTIAN_AIRPORT_KEYS.has(normalizeLocationKey(value)) ||
    /(?:مطار|\bairport\b|\b(?:HBE|CAI|SPX|DBB|HEAL)\b)/i.test(value);
}

export function isAirportToAirportRoute(origin: string, destination: string): boolean {
  return isAirportLocation(origin) && isAirportLocation(destination);
}

export function getMinimumBookingNoticeMinutes(...locations: string[]): number {
  return locations.some(isAirportLocation)
    ? MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES
    : MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES;
}

/**
 * A booking time is a Cairo wall-clock time, not the device's own zone: the trip
 * happens in Egypt whichever country the customer is booking from, and the
 * server has always measured the notice against Africa/Cairo.
 */
function localDateTimeValue(dateValue: string, timeValue: string): number | null {
  if (!isValidDateInput(dateValue) || !isValidTimeInput(timeValue)) return null;
  return cairoWallClockToEpoch(dateValue, timeValue);
}

/** Returns false for invalid date/time inputs; callers validate those separately. */
export function isAtLeastMinutesFromNow(
  dateValue: string,
  timeValue: string,
  minimumMinutes: number,
  now: Date = new Date()
): boolean {
  const target = localDateTimeValue(dateValue, timeValue);
  if (target === null || !Number.isFinite(minimumMinutes) || minimumMinutes < 0) return false;
  return target - now.getTime() >= minimumMinutes * 60_000;
}

/** Compares two locally entered trip departure times, including dates across midnight. */
export function isAtLeastMinutesAfter(
  earlierDate: string,
  earlierTime: string,
  laterDate: string,
  laterTime: string,
  minimumMinutes: number
): boolean {
  const earlier = localDateTimeValue(earlierDate, earlierTime);
  const later = localDateTimeValue(laterDate, laterTime);
  if (earlier === null || later === null || !Number.isFinite(minimumMinutes) || minimumMinutes < 0) {
    return false;
  }
  return later - earlier >= minimumMinutes * 60_000;
}

/** Today in Cairo, the calendar the booking form and its `min` date use. */
export function getLocalDateInputValue(date: Date = new Date()): string {
  return cairoDateInputValue(date);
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
  maxPassengers: number;
}

export const SERVICE_CATEGORIES: Record<ServiceCategoryKey, ServiceCategoryMeta> = {
  sedan_comfort: {
    key: 'sedan_comfort',
    code: 'COMFORT SEDAN',
    titleAr: 'سيدان مريحة',
    titleEn: 'Comfort Sedan',
    fullLabelAr: 'Comfort Sedan — سيدان مريحة',
    descriptionAr:
      'انتقال خاص للأفراد والرحلات الصغيرة حتى 3 ركاب و3 حقائب؛ مناسب لمشاوير الإسكندرية إلى المطارات عندما تريد سيارة مخصصة لك ولرفاقك.',
    legacyVehicleCategoryId: 'sedan-luxury',
    minPassengers: 1,
    maxPassengers: 3,
  },
  suv_premium: {
    key: 'suv_premium',
    code: 'PREMIUM',
    titleAr: 'بريميوم',
    titleEn: 'Premium',
    fullLabelAr: 'Premium — بريميوم',
    descriptionAr:
      'مساحة أوسع لرحلاتك الخاصة؛ تناسب حتى 3 ركاب مع حتى 4 حقائب، أو 4 ركاب مع حتى 3 حقائب، أو 5 ركاب مع حتى حقيبة واحدة، وفق قواعد السعة المعتمدة.',
    legacyVehicleCategoryId: 'vip-suv',
    minPassengers: 1,
    maxPassengers: 5,
  },
  mini_van: {
    key: 'mini_van',
    code: 'MINI VAN',
    titleAr: 'ميني فان',
    titleEn: 'Mini Van',
    fullLabelAr: 'MINI VAN — ميني فان',
    descriptionAr:
      'فئة ميني فان للمجموعات الصغيرة؛ تستوعب حتى 4 ركاب و5 حقائب كحد أقصى.',
    legacyVehicleCategoryId: 'family-van',
    minPassengers: 1,
    maxPassengers: 4,
  },
  mini_van_premium: {
    key: 'mini_van_premium',
    code: 'PREMIUM MINI VAN',
    titleAr: 'ميني فان فخمة',
    titleEn: 'Premium Mini Van',
    fullLabelAr: 'Premium Mini Van — ميني فان فخمة',
    descriptionAr:
      'فئة ضيافة مستقلة بمقصورة أوسع، متاحة حتى 3 ركاب مع حتى 5 حقائب أو 5 ركاب مع حتى حقيبة واحدة؛ ويُحدد سعرها بعد مراجعة تفاصيل الرحلة.',
    legacyVehicleCategoryId: 'premium-minivan',
    minPassengers: 1,
    maxPassengers: 5,
  },
  van: {
    key: 'van',
    code: 'VAN',
    titleAr: 'فان',
    titleEn: 'Van',
    fullLabelAr: 'Van — فان',
    descriptionAr:
      'فئة فان للمجموعات والحمولات الكبيرة، بسعة تصل إلى 10 ركاب و10 حقائب؛ ويُحدد سعرها بعد مراجعة تفاصيل الرحلة.',
    legacyVehicleCategoryId: 'hiace-van',
    minPassengers: 1,
    maxPassengers: 10,
  },
};

export const AIRPORT_TRANSFER_ADVANTAGES: string[] = [
  'رسوم الطريق ودخول المطار مشمولة في السعر.',
  'إمكانية التعديل أو الإلغاء وفق سياسة الحجز.',
  'رحلة خاصة وخصوصية كاملة دون مشاركة السيارة مع أي راكب آخر.',
  'مراجعة سريعة لطلب الحجز وتأكيد التفاصيل بعد الاتفاق.',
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

export const DAILY_RENTAL_HEADING_AR = 'لديك أكثر من مشوار اليوم؟ رتّبها في باقة واحدة داخل الإسكندرية';
export const DAILY_RENTAL_INTRO_AR =
  'إذا كان جدولك يتضمن أكثر من مشوار داخل الإسكندرية، فاختر باقة سيارة بسائق بمدة ومسافة محددتين: 8 ساعات حتى 120 كم، أو 12 ساعة حتى 150 كم. قارن وقت الاستخدام والمسافة المتوقعة قبل الاختيار؛ فأي طلب يتجاوز حد الساعات أو الكيلومترات أو يخرج عن نطاق الإسكندرية يحتاج إلى مراجعة منفصلة قبل التأكيد.';

export const DAILY_RENTAL_PACKAGES: DailyRentalPackage[] = [
  {
    id: 'daily-rental-8h',
    titleEn: 'Daily Rental – 8 Hours',
    titleAr: DAILY_RENTAL_FARES['daily-rental-8h'].titleAr,
    priceEgp: DAILY_RENTAL_FARES['daily-rental-8h'].price,
    maxHours: DAILY_RENTAL_FARES['daily-rental-8h'].maxHours,
    maxKm: DAILY_RENTAL_FARES['daily-rental-8h'].maxKm,
    durationLabelAr: 'حتى 8 ساعات',
    distanceLabelAr: 'حتى 120 كم',
    scopeLabelAr: 'داخل الإسكندرية',
    descriptionAr:
      'اختر باقة 8 ساعات إذا كانت تحركاتك متتابعة خلال جزء كبير من اليوم داخل الإسكندرية. الحد يصل إلى 120 كم؛ رتّب محطاتك ضمن المدة والمسافة، وراجع السعر المعلن قبل إرسال الطلب.',
  },
  {
    id: 'daily-rental-12h',
    titleEn: 'Daily Rental – 12 Hours',
    titleAr: DAILY_RENTAL_FARES['daily-rental-12h'].titleAr,
    priceEgp: DAILY_RENTAL_FARES['daily-rental-12h'].price,
    maxHours: DAILY_RENTAL_FARES['daily-rental-12h'].maxHours,
    maxKm: DAILY_RENTAL_FARES['daily-rental-12h'].maxKm,
    durationLabelAr: 'حتى 12 ساعة',
    distanceLabelAr: 'حتى 150 كم',
    scopeLabelAr: 'داخل الإسكندرية',
    descriptionAr:
      'باقة 12 ساعة تناسب جدولًا أطول أو عددًا أكبر من التوقفات داخل الإسكندرية، بحد أقصى 150 كم. قارنها بباقة 8 ساعات وفق وقت البداية ونهاية الاستخدام والمسافة المتوقعة، لا وفق المدة وحدها.',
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
 * Mini Van, Premium Mini Van, and Van are separate pools; Hiace is assigned only to Van.
 */
export const INTERNAL_ASSIGNMENT_POOLS: Record<ServiceCategoryKey, string[]> = {
  sedan_comfort: [
    'Hyundai Elantra CN7 2027',
    'Toyota Corolla 2027',
    'Kia Grand Cerato 2027',
  ],
  suv_premium: [
    'Soueast S07 2027',
    'Kia Sportage 2026',
    'Hyundai Tucson 2026',
    'Jetour X70',
  ],
  mini_van: [
    'Mitsubishi Xpander 2027',
  ],
  mini_van_premium: [
    'Kia Carnival 2027',
  ],
  van: [
    'Toyota Hiace M55 2027',
  ],
};

export function getEligibleInternalAssignmentPool(
  category: ServiceCategoryKey,
  passengersCount: number,
  luggageCount: number
): string[] {
  const pool = INTERNAL_ASSIGNMENT_POOLS[category] || [];
  const capacity = allocateVehicleForTrip({ passengersCount, luggageCount });
  if (!capacity.allowedCategories.includes(category)) return [];
  if (category !== 'suv_premium') return pool;

  // Four passengers with up to three bags are assigned specifically to S07.
  // Three passengers / four bags and five passengers / one bag may use S07 or Jetour.
  if (passengersCount === 4 && luggageCount <= 3) {
    return pool.filter((model) => /Soueast S07/i.test(model));
  }
  if ((passengersCount === 3 && luggageCount === 4) || (passengersCount === 5 && luggageCount <= 1)) {
    return pool.filter((model) => /Soueast S07|Jetour X70/i.test(model));
  }
  return pool;
}

export interface JourneyLocationOption {
  id: string;
  labelAr: string;
  isAirport: boolean;
}

export const STANDARD_JOURNEY_LOCATIONS: JourneyLocationOption[] = [
  { id: 'alexandria', labelAr: 'الإسكندرية', isAirport: false },
  { id: 'borg-el-arab-airport', labelAr: 'مطار الإسكندرية الدولي', isAirport: true },
  { id: 'cairo-airport', labelAr: 'مطار القاهرة الدولي', isAirport: true },
  // The building the ticket names. A terminal is Cairo airport plus a detail:
  // the fare is the airport's fare, never a different route.
  { id: 'cairo-airport-terminal-1', labelAr: 'مطار القاهرة الدولي - مبنى 1', isAirport: true },
  { id: 'cairo-airport-terminal-2', labelAr: 'مطار القاهرة الدولي - مبنى 2', isAirport: true },
  { id: 'cairo-airport-terminal-3', labelAr: 'مطار القاهرة الدولي - مبنى 3', isAirport: true },
  { id: 'sphinx-airport', labelAr: 'مطار سفنكس الدولي', isAirport: true },
  { id: 'el-alamein-airport', labelAr: 'مطار العلمين الدولي (DBB)', isAirport: true },
];

/**
 * Route presentation fields that are not fares. Every figure comes from
 * shared/pricing-fares.js; only the labels and the legacy category id live here.
 */
const OFFICIAL_ROUTE_METADATA: Record<string, { serviceId: string; notes: string }> = {
  'route-alex-borg': {
    serviceId: 'borg-el-arab-airport',
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
  'route-alex-cairo': {
    serviceId: 'cairo-airport',
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
  'route-alex-sphinx': {
    serviceId: 'sphinx-airport',
    notes: 'سعر ثابت لاتجاه واحد بالاتجاهين (ذهاب أو عودة).',
  },
};

export const OFFICIAL_ROUTE_PRICING: PricingRule[] = AIRPORT_ROUTE_FARES.map((fare) => ({
  ...fare,
  serviceId: OFFICIAL_ROUTE_METADATA[fare.id].serviceId,
  vehicleCategoryId: 'sedan-luxury',
  baseRate: fare.sedanPrice,
  notes: OFFICIAL_ROUTE_METADATA[fare.id].notes,
}));

const LOCATION_ALIAS_MAP: Array<{ canonical: string; patterns: string[] }> = [
  {
    canonical: 'alexandria',
    patterns: ['الإسكندرية', 'الاسكندرية', 'اسكندرية', 'إسكندرية', 'alexandria', 'alex'],
  },
  {
    canonical: 'borg-el-arab-airport',
    patterns: [
      'مطار برج العرب الدولي',
      'مطار برج العرب الدولى',
      'مطار برج العرب',
      'مطار الإسكندرية الدولي',
      'مطار الاسكندرية الدولي',
      'مطار برج العرب (مطار الإسكندرية الدولي)',
      'مطار برج العرب (مطار الاسكندرية الدولي)',
      'borg el arab airport',
      'borg el arab international airport',
      'hbe',
    ],
  },
  {
    canonical: 'cairo-airport',
    patterns: [
      'مطار القاهرة الدولي',
      'مطار القاهرة الدولى',
      'مطار القاهرة الدولي - مبنى 1',
      'مطار القاهرة الدولي - مبنى 2',
      'مطار القاهرة الدولي - مبنى 3',
      'مطار القاهرة الدولى - مبنى 1',
      'مطار القاهرة الدولى - مبنى 2',
      'مطار القاهرة الدولى - مبنى 3',
      'مطار القاهرة',
      'مطار القاهره',
      'cairo international airport',
      'cairo airport',
      'cai',
    ],
  },
  {
    canonical: 'sphinx-airport',
    patterns: [
      'مطار سفنكس الدولي',
      'مطار سفنكس الدولى',
      'مطار سفنكس',
      'سفنكس',
      'sphinx international airport',
      'sphinx airport',
      'spx',
    ],
  },
  {
    canonical: 'el-alamein-airport',
    patterns: [
      'مطار العلمين الدولي',
      'مطار العلمين الدولى',
      'مطار العلمين',
      'العلمين الدولي',
      'مطار العلمين الدولي (dbb)',
      'العلمين الدولي dbb',
      'alamein dbb',
      'el alamein international airport',
      'al alamein international airport',
      'el alamein airport',
      'alamein airport',
      'dbb',
      'heal',
    ],
  },
];

/**
 * «مطار القاهرة الدولي - مبنى 3» is Cairo airport plus the building the
 * customer lands in. Kept identical to shared/pricing-locations.js: the
 * building detail is dropped only when the endpoint is decided, so the office
 * still reads which terminal on the booking.
 */
const BUILDING_DETAIL = /\s*[-–—]?\s*(?:مبنى|مبني|مبانى|مباني|terminal|t)\s*(?:\d{1,2}|[٠-٩]{1,2})\s*$/u;

export function normalizeLocationKey(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  for (const entry of LOCATION_ALIAS_MAP) {
    if (entry.patterns.some((p) => p.toLowerCase() === cleaned)) {
      return entry.canonical;
    }
  }

  const withoutBuilding = cleaned.replace(BUILDING_DETAIL, '').trim();
  if (withoutBuilding && withoutBuilding !== cleaned) {
    for (const entry of LOCATION_ALIAS_MAP) {
      if (!entry.canonical.endsWith('-airport')) continue;
      if (entry.patterns.some((p) => p.toLowerCase() === withoutBuilding)) return entry.canonical;
    }
  }

  return cleaned;
}

export const QUOTE_REVIEW_MESSAGE_AR = 'السعر بعد مراجعة تفاصيل الرحلة';

export type MatrixVehicleId =
  | 'soueast-s07'
  | 'mitsubishi-xpander'
  | 'toyota-hiace-m55'
  | 'hyundai-elantra-cn7'
  | 'kia-carnival';
export type RepresentativeVehicleId = MatrixVehicleId;

export interface VehicleAllocationResult {
  passengersCount: number;
  luggageCount: number;
  matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6;
  matrixVehicleId: MatrixVehicleId;
  representativeVehicleId: RepresentativeVehicleId;
  representativeModelNameAr: string;
  representativeModelNameEn: string;
  representativeColorAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)';
  effectiveCategory: ServiceCategoryKey;
  allowedCategories: ServiceCategoryKey[];
  selectedCategoryEligible: boolean;
  capacityExceededErrorAr: string | null;
  sedanEligible: boolean;
  premiumMiniVanEligible: boolean;
  forcedMiniVan: boolean;
  forcedMiniVanByLuggage: boolean;
  forcedMiniVanByPassengers: boolean;
  exceedsStandardVehicles: boolean;
  requiresAdminVehicleReview: boolean;
  noticeAr: string | null;
}

const MATRIX_VEHICLE_META: Record<
  RepresentativeVehicleId,
  { nameAr: string; nameEn: string; colorAr: 'أسود' | 'أبيض لؤلؤي' | 'فيراني (رمادي معدني)' }
> = {
  'soueast-s07': { nameAr: 'سوايست S07 2027', nameEn: 'Soueast S07 2027', colorAr: 'أسود' },
  'mitsubishi-xpander': {
    nameAr: 'ميتسوبيشي إكسباندر 2027',
    nameEn: 'Mitsubishi Xpander 2027',
    colorAr: 'فيراني (رمادي معدني)',
  },
  'toyota-hiace-m55': {
    nameAr: 'تويوتا هاي إيس M55 2027',
    nameEn: 'Toyota Hiace M55 2027',
    colorAr: 'أبيض لؤلؤي',
  },
  'hyundai-elantra-cn7': {
    nameAr: 'سيدان مريحة',
    nameEn: 'Comfort Sedan',
    colorAr: 'فيراني (رمادي معدني)',
  },
  'kia-carnival': {
    nameAr: 'كيا كارنيفال 2027',
    nameEn: 'Kia Carnival 2027',
    colorAr: 'أسود',
  },
};

/**
 * Approved vehicle capacity matrix. The booking category is a service level, not a customer-selected model.
 * Sedan: up to 3 passengers / 3 bags.
 * Premium SUV: up to 3 passengers / 4 bags, 4 passengers / 1–3 bags (S07), OR 5 passengers / 1 bag.
 * Mini Van (Xpander): up to 4 passengers / 5 bags. Premium Mini Van (Carnival): up to 3 passengers / 5 bags OR 5 passengers / 1 bag.
 * Van (Hiace): up to 10 passengers / 10 bags, and remains selectable as a larger-capacity option for smaller trips.
 * Eligible categories are cumulative: a larger vehicle may be offered for a smaller trip when its own capacity permits.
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

  const exceedsStandardVehicles = pax > 10 || bags > 10;
  const sedanEligible = pax <= 3 && bags <= 3;
  const suvEligible =
    (pax <= 3 && bags <= 4) ||
    (pax === 4 && bags <= 3) ||
    (pax === 5 && bags <= 1);
  // Categories are cumulative: larger vehicles stay available for smaller trips.
  // Xpander's verified fleet capacity is up to four passengers and five bags.
  const miniVanEligible = pax <= 4 && bags <= 5;
  // Carnival's approved operating combinations remain distinct from Xpander's.
  const premiumMiniVanEligible =
    (pax <= 3 && bags <= 5) || (pax === 5 && bags <= 1);
  const smallerCategoryEligible =
    sedanEligible || suvEligible || miniVanEligible || premiumMiniVanEligible;
  // Hiace is the largest option and can also be selected for any trip within its limits.
  const vanEligible = !exceedsStandardVehicles;

  const allowedCategories: ServiceCategoryKey[] = [];
  if (sedanEligible) allowedCategories.push('sedan_comfort');
  if (suvEligible) allowedCategories.push('suv_premium');
  if (miniVanEligible) allowedCategories.push('mini_van');
  if (premiumMiniVanEligible) allowedCategories.push('mini_van_premium');
  if (vanEligible) allowedCategories.push('van');

  let defaultCategory: ServiceCategoryKey;
  let matchedRuleNumber: 1 | 2 | 3 | 4 | 5 | 6;
  if (exceedsStandardVehicles) {
    defaultCategory = 'van';
    matchedRuleNumber = 1;
  } else if (!smallerCategoryEligible) {
    defaultCategory = 'van';
    matchedRuleNumber = pax > 3 ? 2 : 3;
  } else if ((pax <= 3 && bags === 5) || (pax === 4 && bags > 3)) {
    defaultCategory = 'mini_van';
    matchedRuleNumber = 4;
  } else if ((pax <= 3 && bags === 4) || pax === 4 || pax === 5) {
    defaultCategory = 'suv_premium';
    matchedRuleNumber = 6;
  } else {
    defaultCategory = 'sedan_comfort';
    matchedRuleNumber = 5;
  }

  // If Premium Mini Van was explicitly requested but Carnival cannot carry four passengers,
  // capacity takes priority and the booking is escalated to the full-size Van (Hiace).
  if ((params.preferredCategory === 'mini_van_premium' || params.preferredCategory === 'van') && pax === 4 && defaultCategory === 'suv_premium') {
    defaultCategory = 'van';
    matchedRuleNumber = 2;
    if (!allowedCategories.includes('van')) allowedCategories.push('van');
  }

  const effectiveCategory =
    params.preferredCategory && allowedCategories.includes(params.preferredCategory)
      ? params.preferredCategory
      : defaultCategory;

  const representativeVehicleId: RepresentativeVehicleId =
    effectiveCategory === 'sedan_comfort'
      ? 'hyundai-elantra-cn7'
      : effectiveCategory === 'suv_premium'
        ? 'soueast-s07'
        : effectiveCategory === 'mini_van'
          ? 'mitsubishi-xpander'
          : effectiveCategory === 'mini_van_premium'
            ? 'kia-carnival'
            : 'toyota-hiace-m55';

  const meta = MATRIX_VEHICLE_META[representativeVehicleId];
  const forcedMiniVan = defaultCategory === 'mini_van' || defaultCategory === 'van';
  const forcedMiniVanByLuggage = pax <= 3 && bags === 5 && defaultCategory === 'mini_van';
  const forcedMiniVanByPassengers = pax > 3 && defaultCategory === 'van';

  let noticeAr: string | null = null;
  if (exceedsStandardVehicles) {
    noticeAr = 'تتجاوز الحمولة الحد الأقصى المعتمد (10 ركاب أو 10 حقائب). أرسل التفاصيل لمراجعة ترتيب خاص قبل تأكيد الطلب.';
  } else if (params.preferredCategory && !allowedCategories.includes(params.preferredCategory)) {
    noticeAr = 'الفئة المختارة لا تستوعب هذا العدد من الركاب والحقائب. تم تحديد الفئة المتاحة وفق حدود السعة المعتمدة.';
  } else if (defaultCategory === 'van') {
    noticeAr = 'وفق عدد الركاب والحقائب، الفئة المناسبة هي Van بسعة تصل إلى 10 ركاب و10 حقائب.';
  } else if (defaultCategory === 'mini_van') {
    noticeAr = 'وفق عدد الركاب والحقائب، الفئة المناسبة هي Mini Van.';
  }

  return {
    passengersCount: pax,
    luggageCount: bags,
    matchedRuleNumber,
    matrixVehicleId: representativeVehicleId,
    representativeVehicleId,
    representativeModelNameAr: meta.nameAr,
    representativeModelNameEn: meta.nameEn,
    representativeColorAr: meta.colorAr,
    effectiveCategory,
    allowedCategories,
    selectedCategoryEligible: !params.preferredCategory || allowedCategories.includes(params.preferredCategory),
    capacityExceededErrorAr: exceedsStandardVehicles ? 'تتجاوز الحمولة الحد الأقصى المعتمد: 10 ركاب و10 حقائب.' : noticeAr,
    sedanEligible,
    premiumMiniVanEligible,
    forcedMiniVan,
    forcedMiniVanByLuggage,
    forcedMiniVanByPassengers,
    exceedsStandardVehicles,
    requiresAdminVehicleReview:
      effectiveCategory === 'mini_van' ||
      effectiveCategory === 'mini_van_premium' ||
      effectiveCategory === 'van' ||
      exceedsStandardVehicles,
    noticeAr,
  };
}

/**
 * Resolves the representative vehicle and eligible service categories from the approved capacity matrix.
 * Service categories remain customer-facing; vehicle model assignment is internal.
 */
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
  requiresAdminVehicleReview: boolean;
  noticeAr: string | null;
  categorySpecs: Record<
    ServiceCategoryKey,
    {
      allowed: boolean;
      disabledReasonAr: string | null;
      maxPassengers: number;
      maxLuggage: number;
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
  const allowed = allocation.allowedCategories;
  const outOfRange = allocation.exceedsStandardVehicles;

  const unavailable = (category: ServiceCategoryKey, reason: string) =>
    allowed.includes(category) ? null : reason;

  return {
    allowedCategories: allowed,
    effectiveCategory: allocation.effectiveCategory,
    allocation,
    forcedMiniVanByLuggage: allocation.forcedMiniVanByLuggage,
    forcedMiniVanByPassengers: allocation.forcedMiniVanByPassengers,
    exceedsMaxCapacity: outOfRange,
    requiresAdminVehicleReview: allocation.requiresAdminVehicleReview,
    noticeAr: allocation.noticeAr,
    categorySpecs: {
      sedan_comfort: {
        allowed: allowed.includes('sedan_comfort'),
        disabledReasonAr: unavailable('sedan_comfort', 'سعة السيدان حتى 3 ركاب و3 حقائب.'),
        maxPassengers: 3,
        maxLuggage: 3,
      },
      suv_premium: {
        allowed: allowed.includes('suv_premium'),
        disabledReasonAr: unavailable('suv_premium', 'السعة المعتمدة: حتى 3 ركاب و4 حقائب، أو 4 ركاب و1–3 حقائب، أو 5 ركاب وحقيبة واحدة.'),
        maxPassengers: 5,
        maxLuggage: 4,
      },
      mini_van: {
        allowed: allowed.includes('mini_van'),
        disabledReasonAr: unavailable('mini_van', 'السعة المعتمدة: حتى 4 ركاب و5 حقائب.'),
        maxPassengers: 4,
        maxLuggage: 5,
      },
      mini_van_premium: {
        allowed: allowed.includes('mini_van_premium'),
        disabledReasonAr: unavailable('mini_van_premium', 'السعة المعتمدة: حتى 3 ركاب و5 حقائب، أو 5 ركاب وحقيبة واحدة.'),
        maxPassengers: 5,
        maxLuggage: 5,
      },
      van: {
        allowed: allowed.includes('van'),
        disabledReasonAr: unavailable(
          'van',
          outOfRange
            ? 'تجاوزت الحمولة القصوى المعتمدة: 10 ركاب و10 حقائب.'
            : 'تظهر فئة Van عندما تتجاوز الرحلة حدود سعة الفئات الأصغر.'
        ),
        maxPassengers: 10,
        maxLuggage: 10,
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
    | 'unlisted_route'
    | 'invalid_passengers'
    | 'same_location'
    | 'airport_to_airport'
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

  if (allocation.exceedsStandardVehicles) {
    return {
      valid: true,
      requiresSpecialArrangement: true,
      requiresCustomQuote: true,
      quoteReason: 'invalid_passengers',
      fixedPrice: null,
      messageAr: QUOTE_REVIEW_MESSAGE_AR,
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

  if (isAirportToAirportRoute(origin, destination)) {
    return {
      valid: false,
      requiresSpecialArrangement: false,
      requiresCustomQuote: false,
      quoteReason: 'airport_to_airport',
      fixedPrice: null,
      messageAr: 'لا يمكن إرسال حجز انتقال مباشر من مطار إلى مطار عبر هذا النموذج. يرجى التواصل لمراجعة الترتيب.',
    };
  }

  const resolvedCategory = serviceCategory ?? allocation.effectiveCategory;
  if (!allocation.allowedCategories.includes(resolvedCategory)) {
    return {
      valid: false,
      requiresSpecialArrangement: false,
      requiresCustomQuote: false,
      quoteReason: 'category_mismatch',
      fixedPrice: null,
      messageAr:
        allocation.noticeAr || 'يرجى اعتماد فئة الخدمة المتوافقة مع عدد الركاب والأمتعة.',
    };
  }

  const activeRules = extractStructuredRouteRules(pricingRules).filter(
    (r) => r.isActive !== false
  );

  const matchesDirectRoute = (r: PricingRule) =>
    normalizeLocationKey(r.origin || '') === originKey &&
    normalizeLocationKey(r.destination || '') === destKey;

  const matchesAllowedReverseRoute = (r: PricingRule) =>
    r.bidirectional === true &&
    normalizeLocationKey(r.origin || '') === destKey &&
    normalizeLocationKey(r.destination || '') === originKey;

  // An explicitly configured route for this direction must always take precedence.
  // Reverse-direction pricing is only a fallback when the route owner opted into it.
  const matchedRule =
    activeRules.find(matchesDirectRoute) ||
    activeRules.find(matchesAllowedReverseRoute);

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
    priceForCategory =
      typeof matchedRule.vanPrice === 'number' && matchedRule.vanPrice > 0
        ? matchedRule.vanPrice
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
            : resolvedCategory === 'van'
              ? 'van_unconfigured'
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

export function buildDailyRentalWhatsAppMessage(params: {
  customerName: string;
  customerPhone: string;
  pkg: DailyRentalPackage;
  usageDate: string;
  startTime: string;
  notes?: string;
}): string {
  const lines = [
    'طلب حجز خدمة التأجير اليومي داخل الإسكندرية',
    '',
    `الاسم: ${params.customerName || 'غير محدد'}`,
    `رقم التواصل: ${params.customerPhone || 'غير محدد'}`,
    '',
    `الباقة: ${params.pkg.titleEn} (${params.pkg.titleAr})`,
    `سعر الباقة: ${formatEgp(params.pkg.priceEgp)}`,
    `مدة الاستخدام: ${params.pkg.durationLabelAr}`,
    `المسافة المسموحة: ${params.pkg.distanceLabelAr}`,
    `نطاق الخدمة: ${params.pkg.scopeLabelAr}`,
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


/** Airport flight details are relevant when either end of the route is an airport. */
export function shouldShowAirportFlightFieldsForRoute(location: string): boolean {
  return isAirportLocation(location);
}
export function shouldShowAirportFlightFields(tripType: string): boolean {
  return tripType === 'استقبال من المطار';
}
export function shouldShowOccasionContext(tripType: string): boolean {
  return tripType === 'رحلة خاصة أو سياحية' || tripType === 'انتقال داخلي';
}

/**
 * The service type a route implies. An airport at one end is an airport trip in
 * that direction; a route between two non-airport places only corrects a
 * service type that still claims an airport, so a deliberate «رحلة خاصة أو
 * سياحية» choice is never overwritten.
 */
export function syncTripTypeWithRoute(currentTripType: string, origin: string, destination: string): string {
  const originAirport = isAirportLocation(origin);
  const destinationAirport = isAirportLocation(destination);
  // Two airports is refused by the route rules; leave the type for that message.
  if (originAirport && destinationAirport) return currentTripType;
  if (originAirport) return 'استقبال من المطار';
  if (destinationAirport) return 'توصيل إلى المطار';
  return currentTripType === 'استقبال من المطار' || currentTripType === 'توصيل إلى المطار'
    ? 'انتقال داخلي'
    : currentTripType;
}
