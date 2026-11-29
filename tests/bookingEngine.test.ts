import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateVehicleForTrip,
  calculateTripQuote,
  getInternalAssignmentOptions,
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

test('Sedan Comfort accepts up to 3 people and 3 bags', () => {
  const allocation = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 3, preferredCategory: 'sedan_comfort' });
  assert.equal(allocation.effectiveCategory, 'sedan_comfort');
  assert.equal(allocation.sedanEligible, true);
  assert.equal(allocation.requiresCapacityReview, false);
  const quote = calculateTripQuote({ origin: 'الإسكندرية', destination: 'مطار برج العرب الدولي', passengersCount: 3, luggageCount: 3, serviceCategory: 'sedan_comfort', pricingRules: OFFICIAL_ROUTE_PRICING });
  assert.equal(quote.fixedPrice, 850);
  assert.equal(quote.requiresCustomQuote, false);
});

test('Default class recommendation follows the smallest approved fit without inventing capacity', () => {
  const threePeopleFourBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 4 });
  assert.equal(threePeopleFourBags.effectiveCategory, 'suv_premium');
  assert.equal(threePeopleFourBags.requiresCapacityReview, false);
  const fivePeopleOneBag = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1 });
  assert.equal(fivePeopleOneBag.effectiveCategory, 'mini_van');
  assert.equal(fivePeopleOneBag.requiresCapacityReview, false);
  const fourPeople = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 1 });
  assert.equal(fourPeople.effectiveCategory, 'suv_premium');
  assert.equal(fourPeople.requiresCapacityReview, true);
  const sixPeople = allocateVehicleForTrip({ passengersCount: 6, luggageCount: 1 });
  assert.equal(sixPeople.effectiveCategory, 'van');
  assert.equal(sixPeople.requiresCapacityReview, true);
});

test('Internal assignment options never cross category or vehicle-specific capacity limits', () => {
  const premiumFourBags = getInternalAssignmentOptions('suv_premium', 3, 4);
  assert.deepEqual(premiumFourBags, ['Soueast S07 2027', 'Jetour X70']);
  const premiumFivePeople = getInternalAssignmentOptions('suv_premium', 5, 1);
  assert.deepEqual(premiumFivePeople, ['Soueast S07 2027', 'Jetour X70']);
  const premiumThreeBags = getInternalAssignmentOptions('suv_premium', 3, 3);
  assert.equal(premiumThreeBags.length, 4);
  assert.deepEqual(getInternalAssignmentOptions('mini_van', 3, 5), ['Mitsubishi Xpander 2026']);
  assert.deepEqual(getInternalAssignmentOptions('van', 10, 10), ['Toyota Hiace M55']);
  assert.deepEqual(getInternalAssignmentOptions('van', 8, 2), []);
  assert.deepEqual(getInternalAssignmentOptions('mini_van', 2, 2), ['Mitsubishi Xpander 2026']);
  assert.deepEqual(getInternalAssignmentOptions('sedan_comfort', 3, 4), []);
});

test('Premium only auto-accepts the approved capacity combinations; unlisted combinations require review', () => {
  const approvedThree = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 4, preferredCategory: 'suv_premium' });
  assert.equal(approvedThree.effectiveCategory, 'suv_premium');
  assert.equal(approvedThree.requiresCapacityReview, false);
  const approvedFive = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1, preferredCategory: 'suv_premium' });
  assert.equal(approvedFive.requiresCapacityReview, false);
  const unlistedFour = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 1, preferredCategory: 'suv_premium' });
  assert.equal(unlistedFour.effectiveCategory, 'suv_premium');
  assert.equal(unlistedFour.requiresCapacityReview, true);
  const quote = calculateTripQuote({ origin: 'الإسكندرية', destination: 'مطار برج العرب الدولي', passengersCount: 4, luggageCount: 1, serviceCategory: 'suv_premium', pricingRules: OFFICIAL_ROUTE_PRICING });
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.quoteReason, 'capacity_review');
  assert.equal(quote.fixedPrice, null);
});

test('Mini Van and Premium Mini Van use the approved capacity matrix, not generic 4/5 limits', () => {
  const approved = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 5, preferredCategory: 'mini_van' });
  assert.equal(approved.effectiveCategory, 'mini_van');
  assert.equal(approved.requiresCapacityReview, false);
  const fivePeople = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1, preferredCategory: 'mini_van_premium' });
  assert.equal(fivePeople.effectiveCategory, 'mini_van_premium');
  assert.equal(fivePeople.requiresCapacityReview, false);
  const unsupportedFour = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 2, preferredCategory: 'mini_van_premium' });
  assert.equal(unsupportedFour.requiresCapacityReview, true);
  const tooManyBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 6, preferredCategory: 'mini_van' });
  assert.equal(tooManyBags.requiresCapacityReview, true);
});

test('Van is separate and Luxury is always an administrative quote', () => {
  const van = allocateVehicleForTrip({ passengersCount: 10, luggageCount: 10, preferredCategory: 'van' });
  assert.equal(van.effectiveCategory, 'van');
  assert.equal(van.representativeVehicleId, 'toyota-hiace-m55');
  assert.equal(van.requiresCapacityReview, false);
  const luxury = allocateVehicleForTrip({ passengersCount: 2, luggageCount: 1, preferredCategory: 'luxury' });
  assert.equal(luxury.effectiveCategory, 'luxury');
  assert.equal(luxury.representativeVehicleId, 'mercedes-s-class');
  assert.equal(luxury.representativeColorAr, 'أسود');
  assert.equal(luxury.requiresCapacityReview, true);
  assert.deepEqual(getInternalAssignmentOptions('luxury', 2, 1), []);
  const quote = calculateTripQuote({ origin: 'الإسكندرية', destination: 'مطار برج العرب الدولي', passengersCount: 2, luggageCount: 1, serviceCategory: 'luxury', pricingRules: OFFICIAL_ROUTE_PRICING });
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.quoteReason, 'capacity_review');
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
  assert.equal(allocation.requiresCapacityReview, false);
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
