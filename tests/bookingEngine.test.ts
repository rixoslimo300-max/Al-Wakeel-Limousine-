import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateVehicleForTrip,
  calculateTripQuote,
  getLocalDateInputValue,
  OFFICIAL_ROUTE_PRICING,
  shouldShowAirportFlightFields,
  shouldShowAirportFlightFieldsForRoute,
  shouldShowOccasionContext,
  getPremiumUpgradeAdvice,
} from '../src/lib/bookingEngine.ts';

test('airport flight fields are shown only for airport pickup bookings', () => {
  assert.equal(shouldShowAirportFlightFields('استقبال من المطار'), true);
  assert.equal(shouldShowAirportFlightFields('توصيل إلى المطار'), false);
  assert.equal(shouldShowAirportFlightFields('انتقال داخلي'), false);
  assert.equal(shouldShowAirportFlightFields('رحلة خاصة أو سياحية'), false);
});

test('return flight fields are shown only when the return pickup is an airport', () => {
  assert.equal(shouldShowAirportFlightFieldsForRoute('مطار برج العرب الدولي'), true);
  assert.equal(shouldShowAirportFlightFieldsForRoute('الإسكندرية'), false);
  assert.equal(shouldShowAirportFlightFieldsForRoute('مطار القاهرة الدولي'), true);
});
test('occasion context appears only for private and tourist bookings', () => {
  assert.equal(shouldShowOccasionContext('رحلة خاصة أو سياحية'), true);
  assert.equal(shouldShowOccasionContext('استقبال من المطار'), false);
  assert.equal(shouldShowOccasionContext('توصيل إلى المطار'), false);
  assert.equal(shouldShowOccasionContext('انتقال داخلي'), false);
});
test('formats the local calendar date without converting it to UTC', () => {
  const localDate = new Date(2026, 10, 28, 0, 30, 0);
  assert.equal(getLocalDateInputValue(localDate), '2026-11-28');
});

test('pads single-digit months and days for date inputs', () => {
  const localDate = new Date(2026, 0, 5, 12, 0, 0);
  assert.equal(getLocalDateInputValue(localDate), '2026-01-05');
});

test('sedan comfort is auto-eligible up to 3 passengers and 2 bags, and enters capacity review at 3 bags without auto-converting', () => {
  const autoEligible = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 2,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(autoEligible.effectiveCategory, 'sedan_comfort');
  assert.equal(autoEligible.selectedCategoryEligible, true);
  assert.equal(autoEligible.sedanEligible, true);
  assert.equal(autoEligible.requiresCapacityReview, false);

  const threeBagsReview = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 3,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(threeBagsReview.effectiveCategory, 'sedan_comfort');
  assert.equal(threeBagsReview.selectedCategoryEligible, true);
  assert.equal(threeBagsReview.sedanNeedsCapacityReview, true);
  assert.equal(threeBagsReview.requiresCapacityReview, true);

  const quoteThreeBags = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 3,
    serviceCategory: 'sedan_comfort',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });
  assert.equal(quoteThreeBags.valid, true);
  assert.equal(quoteThreeBags.requiresCustomQuote, true);
  assert.equal(quoteThreeBags.quoteReason, 'capacity_review');
  assert.equal(quoteThreeBags.fixedPrice, null);
});

test('capacity changes replace stale Sedan selections with Premium when up to 4 passengers and 4 bags fit', () => {
  const fourPassengers = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(fourPassengers.effectiveCategory, 'suv_premium');
  assert.equal(fourPassengers.selectedCategoryEligible, true);

  const fourBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 4,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(fourBags.effectiveCategory, 'suv_premium');
  assert.equal(fourBags.selectedCategoryEligible, true);
  assert.equal(fourBags.forcedMiniVanByLuggage, false);
  assert.equal(fourBags.requiresCapacityReview, false);
  assert.equal(fourBags.representativeVehicleId, 'soueast-s07');
});

test('four bags remain eligible for Premium SUV and do not trigger Mini Van routing', () => {
  const fourBagsUnset = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 4,
  });
  assert.equal(fourBagsUnset.allowedCategories.includes('suv_premium'), true);
  assert.equal(fourBagsUnset.allowedCategories.includes('mini_van'), false);
  assert.equal(fourBagsUnset.effectiveCategory, 'suv_premium');
  assert.equal(fourBagsUnset.noticeAr, null);

  const fourBagsPremium = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 4,
    preferredCategory: 'suv_premium',
  });
  assert.equal(fourBagsPremium.effectiveCategory, 'suv_premium');
  assert.equal(fourBagsPremium.representativeVehicleId, 'soueast-s07');
  assert.equal(fourBagsPremium.forcedMiniVan, false);

  const fiveBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 5,
  });
  assert.equal(fiveBags.effectiveCategory, 'mini_van');
  assert.equal(fiveBags.allowedCategories.includes('mini_van'), true);
  assert.equal(fiveBags.representativeVehicleId, 'mitsubishi-xpander');
});

test('premium mini van is strictly limited to 4 passengers and 5 bags with no auto-conversion', () => {
  const eligible = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 5,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(eligible.effectiveCategory, 'mini_van_premium');
  assert.equal(eligible.selectedCategoryEligible, true);

  const tooManyPassengers = allocateVehicleForTrip({
    passengersCount: 5,
    luggageCount: 2,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(tooManyPassengers.effectiveCategory, 'mini_van');
  assert.equal(tooManyPassengers.selectedCategoryEligible, true);
  assert.equal(tooManyPassengers.forcedMiniVanByPassengers, true);

  const tooManyBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 6,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(tooManyBags.effectiveCategory, 'mini_van');
  assert.equal(tooManyBags.selectedCategoryEligible, true);
  assert.equal(tooManyBags.forcedMiniVanByLuggage, true);
});


test('outbound and return routes are evaluated independently when the return needs a quote', () => {
  const outbound = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 2,
    serviceCategory: 'sedan_comfort',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });
  const returnLeg = calculateTripQuote({
    origin: 'مطار برج العرب الدولي',
    destination: 'عنوان غير مدرج',
    passengersCount: 2,
    luggageCount: 2,
    serviceCategory: 'sedan_comfort',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });

  assert.equal(outbound.fixedPrice, 850);
  assert.equal(returnLeg.requiresCustomQuote, true);
  assert.equal(returnLeg.fixedPrice, null);
  assert.equal(returnLeg.quoteReason, 'unlisted_route');
});

test('a missing route/category price is a quote state and never a zero fare', () => {
  const quote = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'موقع غير مدرج',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });

  assert.equal(quote.valid, true);
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.fixedPrice, null);
  assert.equal(quote.quoteReason, 'unlisted_route');
});

test('Premium advice prioritizes a declared special occasion and uses its context', () => {
  const advice = getPremiumUpgradeAdvice({
    tripType: 'رحلة خاصة أو سياحية',
    isSpecialOccasionBooking: true,
    occasionType: 'عشاء خاص',
    hasReturnTrip: true,
    pickupLocation: 'الإسكندرية',
    passengersCount: 2,
    luggageCount: 1,
  });
  assert.equal(advice.headline, 'رحلتك مرتبطة بـعشاء خاص');
  assert.match(advice.body, /قارن فئة Premium/);
});

test('Premium advice changes for airport pickup and never implies urgency', () => {
  const advice = getPremiumUpgradeAdvice({
    tripType: 'استقبال من المطار',
    isSpecialOccasionBooking: false,
    hasReturnTrip: false,
    pickupLocation: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
  });
  assert.match(advice.headline, /المطار/);
  assert.match(advice.body, /قارن Premium/);
  assert.doesNotMatch(advice.body, /ينفد|احجز الآن فورًا|آخر فرصة/);
});

test('Premium advice explains capacity when passenger or luggage needs make it relevant', () => {
  const advice = getPremiumUpgradeAdvice({
    tripType: 'انتقال داخلي',
    isSpecialOccasionBooking: false,
    hasReturnTrip: false,
    pickupLocation: 'الإسكندرية',
    passengersCount: 3,
    luggageCount: 3,
  });
  assert.match(advice.body, /4 ركاب و4 حقائب/);
  assert.match(advice.body, /3 حقائب/);
});

test('Premium advice uses a separate return-trip message when no higher-priority context applies', () => {
  const advice = getPremiumUpgradeAdvice({
    tripType: 'انتقال داخلي',
    isSpecialOccasionBooking: false,
    hasReturnTrip: true,
    pickupLocation: 'الإسكندرية',
    passengersCount: 2,
    luggageCount: 1,
  });
  assert.match(advice.headline, /الرحلتين/);
});
