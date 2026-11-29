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

test('Sedan Comfort supports up to 3 passengers and 3 bags without capacity review', () => {
  const allocation = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 3,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(allocation.effectiveCategory, 'sedan_comfort');
  assert.equal(allocation.selectedCategoryEligible, true);
  assert.equal(allocation.sedanEligible, true);
  assert.equal(allocation.requiresCapacityReview, false);

  const quote = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 3,
    luggageCount: 3,
    serviceCategory: 'sedan_comfort',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });
  assert.equal(quote.valid, true);
  assert.equal(quote.fixedPrice, 850);
  assert.equal(quote.requiresCustomQuote, false);
});

test('SUV Premium eligibility follows the model-specific approved capacities', () => {
  const soueastAndJetour = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 4, preferredCategory: 'suv_premium' });
  assert.equal(soueastAndJetour.selectedCategoryEligible, true);
  assert.equal(soueastAndJetour.effectiveCategory, 'mini_van');

  const fivePassengersOneBag = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1, preferredCategory: 'suv_premium' });
  assert.equal(fivePassengersOneBag.selectedCategoryEligible, true);

  const threePassengersFiveBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 5, preferredCategory: 'suv_premium' });
  assert.equal(threePassengersFiveBags.effectiveCategory, 'mini_van');
});

test('luggage and passenger thresholds force the correct larger category', () => {
  const twoPassengersFourBags = allocateVehicleForTrip({
    passengersCount: 2, luggageCount: 4, preferredCategory: 'suv_premium',
  });
  assert.equal(twoPassengersFourBags.effectiveCategory, 'mini_van');
  assert.equal(twoPassengersFourBags.selectedCategoryEligible, true);

  const twoPassengersSixBags = allocateVehicleForTrip({
    passengersCount: 2, luggageCount: 6, preferredCategory: 'suv_premium',
  });
  assert.equal(twoPassengersSixBags.effectiveCategory, 'van');
  assert.equal(twoPassengersSixBags.selectedCategoryEligible, true);

  const fivePassengersOneBag = allocateVehicleForTrip({
    passengersCount: 5, luggageCount: 1, preferredCategory: 'suv_premium',
  });
  assert.equal(fivePassengersOneBag.effectiveCategory, 'suv_premium');

  const sixPassengersNoBags = allocateVehicleForTrip({
    passengersCount: 6, luggageCount: 0, preferredCategory: 'suv_premium',
  });
  assert.equal(sixPassengersNoBags.effectiveCategory, 'van');
  assert.equal(sixPassengersNoBags.selectedCategoryEligible, true);
});

test('Mini Van and Premium Mini Van use the Xpander and Carnival combined capacity rule', () => {
  const eligibleXpander = allocateVehicleForTrip({
    passengersCount: 3, luggageCount: 5, preferredCategory: 'mini_van',
  });
  assert.equal(eligibleXpander.effectiveCategory, 'mini_van');
  assert.equal(eligibleXpander.selectedCategoryEligible, true);
  assert.equal(eligibleXpander.representativeVehicleId, 'mitsubishi-xpander');

  const eligibleCarnival = allocateVehicleForTrip({
    passengersCount: 5, luggageCount: 1, preferredCategory: 'mini_van_premium',
  });
  assert.equal(eligibleCarnival.effectiveCategory, 'mini_van_premium');
  assert.equal(eligibleCarnival.selectedCategoryEligible, true);
  assert.equal(eligibleCarnival.representativeVehicleId, 'kia-carnival');

  const invalidCombination = allocateVehicleForTrip({
    passengersCount: 5, luggageCount: 2, preferredCategory: 'mini_van_premium',
  });
  assert.equal(invalidCombination.selectedCategoryEligible, false);
});

test('Van is a separate Hiace category for larger loads up to 10 passengers and 10 bags', () => {
  const van = allocateVehicleForTrip({
    passengersCount: 10, luggageCount: 10, preferredCategory: 'van',
  });
  assert.equal(van.effectiveCategory, 'van');
  assert.equal(van.selectedCategoryEligible, true);
  assert.equal(van.representativeVehicleId, 'toyota-hiace-m55');
  assert.equal(van.allowedCategories.includes('van'), true);

  const overCapacity = allocateVehicleForTrip({
    passengersCount: 11, luggageCount: 10, preferredCategory: 'van',
  });
  assert.equal(overCapacity.selectedCategoryEligible, false);
});

test('Van remains selectable when explicitly requested for a smaller group within Hiace limits', () => {
  const van = allocateVehicleForTrip({
    passengersCount: 2, luggageCount: 1, preferredCategory: 'van',
  });
  assert.equal(van.effectiveCategory, 'van');
  assert.equal(van.selectedCategoryEligible, true);
  assert.equal(van.allowedCategories.includes('van'), true);
});

test('Luxury is selectable but requires manual capacity and price review', () => {
  const luxury = allocateVehicleForTrip({
    passengersCount: 2, luggageCount: 1, preferredCategory: 'luxury',
  });
  assert.equal(luxury.effectiveCategory, 'luxury');
  assert.equal(luxury.selectedCategoryEligible, true);
  assert.equal(luxury.requiresCapacityReview, true);
  assert.equal(luxury.representativeVehicleId, 'mercedes-s-class');

  const quote = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'luxury',
    pricingRules: OFFICIAL_ROUTE_PRICING,
  });
  assert.equal(quote.valid, true);
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.fixedPrice, null);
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
  assert.match(advice.body, /قارن فئة Premium/);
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
  assert.match(advice.body, /سوايست S07 وجيتور X70/);
  assert.match(advice.body, /السيدان فتناسب حتى 3 أفراد و3 حقائب/);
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
