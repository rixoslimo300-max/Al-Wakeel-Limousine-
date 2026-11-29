import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateVehicleForTrip,
  calculateTripQuote,
  getLocalDateInputValue,
  OFFICIAL_ROUTE_PRICING,
} from '../src/lib/bookingEngine.ts';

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

test('capacity changes replace stale Sedan selections with a suitable service category', () => {
  const fourPassengers = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(fourPassengers.effectiveCategory, 'suv_premium');
  assert.equal(fourPassengers.selectedCategoryEligible, true);

  const fourBags = allocateVehicleForTrip({
    passengersCount: 2,
    luggageCount: 4,
    preferredCategory: 'sedan_comfort',
  });
  assert.equal(fourBags.effectiveCategory, 'mini_van');
  assert.equal(fourBags.selectedCategoryEligible, true);
  assert.equal(fourBags.forcedMiniVanByLuggage, true);
  assert.equal(fourBags.requiresCapacityReview, true);
});

test('more than 3 bags automatically recommends Mini Van and preserves eligible Premium Mini Van', () => {
  const fourBagsUnset = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 4,
  });
  assert.equal(fourBagsUnset.allowedCategories.includes('mini_van'), true);
  assert.equal(fourBagsUnset.effectiveCategory, 'mini_van');

  const fourBagsSuv = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 4,
    preferredCategory: 'suv_premium',
  });
  assert.equal(fourBagsSuv.effectiveCategory, 'mini_van');
  assert.equal(fourBagsSuv.forcedMiniVanByLuggage, true);
  assert.equal(fourBagsSuv.requiresCapacityReview, true);

  const fourBagsPremium = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 4,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(fourBagsPremium.effectiveCategory, 'mini_van_premium');
  assert.equal(fourBagsPremium.selectedCategoryEligible, true);
  assert.equal(fourBagsPremium.forcedMiniVan, false);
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

test('Luxury is a distinct selectable category and always requires capacity and price review', () => {
  const allocation = allocateVehicleForTrip({ passengersCount: 2, luggageCount: 1, preferredCategory: 'luxury' });
  assert.equal(allocation.effectiveCategory, 'luxury');
  assert.equal(allocation.representativeVehicleId, 'mercedes-s-class');
  assert.equal(allocation.representativeColorAr, 'أسود');
  assert.equal(allocation.requiresCapacityReview, true);
  assert.equal(allocation.requiresAdminVehicleReview, true);
  const quote = calculateTripQuote({ origin: 'الإسكندرية', destination: 'مطار برج العرب الدولي', passengersCount: 2, luggageCount: 1, serviceCategory: 'luxury', pricingRules: OFFICIAL_ROUTE_PRICING });
  assert.equal(quote.valid, true);
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.quoteReason, 'capacity_review');
  assert.equal(quote.fixedPrice, null);
});

test('Van is a separate category and uses Hiace only at its configured 10-person capacity', () => {
  const defaultAllocation = allocateVehicleForTrip({ passengersCount: 10, luggageCount: 10 });
  assert.equal(defaultAllocation.effectiveCategory, 'van');
  const allocation = allocateVehicleForTrip({ passengersCount: 10, luggageCount: 10, preferredCategory: 'van' });
  assert.equal(allocation.effectiveCategory, 'van');
  assert.equal(allocation.representativeVehicleId, 'toyota-hiace-m55');
  assert.equal(allocation.requiresCapacityReview, true);
  const quote = calculateTripQuote({ origin: 'الإسكندرية', destination: 'مطار برج العرب الدولي', passengersCount: 10, luggageCount: 10, serviceCategory: 'van', pricingRules: OFFICIAL_ROUTE_PRICING });
  assert.equal(quote.valid, true);
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.fixedPrice, null);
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
