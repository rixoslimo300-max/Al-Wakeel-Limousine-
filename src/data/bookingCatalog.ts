import type { PricingRule } from '../types';
import { AIRPORT_ROUTE_FARES, DAILY_RENTAL_FARES } from '../../shared/pricing-fares.js';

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

/**
 * Small, synchronous catalogue data needed to paint the public entry route.
 * Keep it independent from bookingEngine so informational pages do not pull
 * the booking validation and decision tree into their initial JavaScript.
 * All fare values continue to come from shared/pricing-fares.js.
 */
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

/**
 * Route presentation fields are not fares. All fare values are sourced from
 * shared/pricing-fares.js; only service labels and legacy category metadata
 * are defined here.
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

/** Preserve the approved-route fallback without loading booking decision logic. */
export function extractStructuredRouteRules(rules: PricingRule[]): PricingRule[] {
  const structured = rules.filter(
    (rule) => Boolean(rule.origin?.trim() && rule.destination?.trim())
  );
  return structured.length > 0 ? structured : OFFICIAL_ROUTE_PRICING;
}
