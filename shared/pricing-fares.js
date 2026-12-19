/**
 * The single source of truth for the published fares.
 *
 * Both sides of a booking read this file:
 *   - the app, through src/lib/bookingEngine.ts (the customer's quote)
 *   - the booking-reminders worker, through workers/booking-reminders/booking-pricing.js
 *     (the authoritative price recorded with the booking)
 *
 * Change a fare here and nowhere else. Nothing in this file may be copied into
 * another file: a test (tests/pricingSingleSource.test.ts) fails if the app and
 * the worker ever disagree, and if these figures reappear outside this file.
 *
 * Operator overrides still come from Firestore `pricingRules`, merged over these
 * fallbacks per category, exactly as before.
 */

/**
 * Airport transfer fares: one-way price in EGP per vehicle category, valid in
 * either direction. A null fare means the category is quoted after review.
 * `id` is the fallback rule id the worker reports as matchedRuleId.
 */
export const AIRPORT_ROUTE_FARES = [
  {
    id: 'route-alex-borg',
    routeName: 'الإسكندرية ↔ مطار برج العرب الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    sedanPrice: 850,
    suvPrice: 1200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
  {
    id: 'route-alex-cairo',
    routeName: 'الإسكندرية ↔ مطار القاهرة الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
  {
    id: 'route-alex-sphinx',
    routeName: 'الإسكندرية ↔ مطار سفنكس الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار سفنكس الدولي',
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
];

/**
 * Daily rental packages inside Alexandria. The fare and the usage limits travel
 * together because the customer sees both and the server enforces both.
 */
export const DAILY_RENTAL_FARES = {
  'daily-rental-8h': {
    titleAr: '8 ساعات تجمع مشاوير يومك',
    price: 2800,
    maxHours: 8,
    maxKm: 120,
  },
  'daily-rental-12h': {
    titleAr: '12 ساعة ليوم طويل من الالتزامات',
    price: 3600,
    maxHours: 12,
    maxKm: 150,
  },
};

/**
 * Minimum booking notice and the minimum gap between the outbound and return
 * legs, in minutes. The form validates against these and the worker re-checks
 * them, so both sides must read the same numbers.
 */
export const BOOKING_TIMING_MINUTES = {
  standardNotice: 120,
  airportNotice: 240,
  returnGap: 120,
};
