/**
 * The single source of truth for which pricing endpoint a booking leg resolves to.
 *
 * Both sides of a booking read this file:
 *   - the app, through src/lib/bookingDecision.ts (the customer's quote)
 *   - the booking-reminders worker, through workers/booking-reminders/booking-pricing.js
 *     and worker.js (the price recorded with the booking)
 *
 * Why it exists: the customer must never see one price and have another
 * recorded. A leg resolves to an endpoint from, in order:
 *   1. its coordinates, verified by the worker (Egypt, city or airport identity)
 *   2. a verified airport name the app itself offers
 *   3. the confirmed city from the app's places directory
 * Anything else is unresolved, and an unresolved leg is quoted "after review"
 * on both sides instead of showing a number that will not be recorded.
 */

/**
 * Route names the published fares are written against. `endpoint` is the exact
 * string a pricing rule uses for this place.
 */
export const PRICING_PLACES = [
  {
    key: 'alexandria',
    endpoint: 'الإسكندرية',
    city: 'الإسكندرية',
    kind: 'city',
    values: ['الإسكندرية', 'الاسكندرية', 'اسكندرية', 'إسكندرية', 'alexandria', 'alex'],
  },
  {
    key: 'borg-el-arab-airport',
    endpoint: 'مطار برج العرب الدولي',
    city: 'برج العرب',
    kind: 'airport',
    values: [
      'مطار برج العرب الدولي', 'مطار برج العرب الدولى', 'مطار برج العرب', 'مطار برج العرب (مطار الإسكندرية الدولي)', 'مطار الإسكندرية الدولي', 'مطار الاسكندرية الدولي', 'borg el arab airport',
      'borg el arab international airport', 'hbe',
    ],
  },
  {
    key: 'cairo-airport',
    endpoint: 'مطار القاهرة الدولي',
    city: 'القاهرة',
    kind: 'airport',
    values: ['مطار القاهرة الدولي', 'مطار القاهرة الدولى', 'مطار القاهرة', 'مطار القاهره', 'cairo international airport', 'cairo airport', 'cai'],
  },
  {
    key: 'sphinx-airport',
    endpoint: 'مطار سفنكس الدولي',
    city: 'الجيزة',
    kind: 'airport',
    values: ['مطار سفنكس الدولي', 'مطار سفنكس الدولى', 'مطار سفنكس', 'سفنكس', 'sphinx international airport', 'sphinx airport', 'spx'],
  },
  {
    key: 'el-alamein-airport',
    endpoint: 'مطار العلمين الدولي',
    city: 'الضبعة',
    kind: 'airport',
    values: [
      'مطار العلمين الدولي', 'مطار العلمين الدولى', 'مطار العلمين', 'العلمين الدولي', 'مطار العلمين الدولي (dbb)',
      'العلمين الدولي dbb', 'alamein dbb', 'el alamein international airport',
      'al alamein international airport', 'el alamein airport', 'alamein airport', 'dbb', 'heal',
    ],
  },
];

/**
 * «مطار القاهرة الدولي - مبنى 3» is Cairo airport plus the building the
 * customer lands in. The building is kept in the label the office reads and
 * dropped only here, where the endpoint the published fares are written
 * against is decided: a terminal is never a different route.
 */
const BUILDING_DETAIL = /\s*[-–—]?\s*(?:مبنى|مبني|مبانى|مباني|terminal|t)\s*(?:\d{1,2}|[٠-٩]{1,2})\s*$/u;

/**
 * Canonical key for a place label, or the cleaned label itself when it is not a
 * known place. Kept identical to the previous server behaviour so stored
 * pricing rules keep matching.
 */
export function normalizePricingLocation(value) {
  const cleaned = String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  for (const place of PRICING_PLACES) {
    if (place.values.some((candidate) => candidate.toLowerCase() === cleaned)) return place.key;
  }
  const withoutBuilding = cleaned.replace(BUILDING_DETAIL, '').trim();
  if (withoutBuilding && withoutBuilding !== cleaned) {
    for (const place of PRICING_PLACES) {
      if (place.kind !== 'airport') continue;
      if (place.values.some((candidate) => candidate.toLowerCase() === withoutBuilding)) return place.key;
    }
  }
  return cleaned;
}

/** The airport entry for a label, or null. */
export function findPricingAirport(value) {
  const key = normalizePricingLocation(value);
  if (!key) return null;
  return PRICING_PLACES.find((place) => place.kind === 'airport' && place.key === key) || null;
}

/** The city entry for a label, or null. */
export function findPricingCity(value) {
  const key = normalizePricingLocation(value);
  if (!key) return null;
  return PRICING_PLACES.find((place) => place.kind === 'city' && place.key === key) || null;
}

/**
 * Resolve a leg from what the customer actually chose: the free-text label and
 * the city the places directory confirmed for it.
 *
 * status:
 *   verified_airport_label — the label is one of the airports the app offers
 *   verified_city          — the confirmed city is one the published fares use
 *   unresolved             — nothing verified; the leg must be quoted on review
 */
export function resolvePricingEndpointFromLabels({ label = '', city = '' } = {}) {
  const airport = findPricingAirport(label) || findPricingAirport(city);
  if (airport) {
    return { endpoint: airport.endpoint, city: airport.city, status: 'verified_airport_label' };
  }
  const cityEntry = findPricingCity(city) || findPricingCity(label);
  if (cityEntry) {
    return { endpoint: cityEntry.endpoint, city: cityEntry.city, status: 'verified_city' };
  }
  return { endpoint: '', city: '', status: 'unresolved' };
}

/** True when a label names one of the airports the published fares cover. */
export function isPricingAirportLabel(value) {
  return Boolean(findPricingAirport(value));
}
