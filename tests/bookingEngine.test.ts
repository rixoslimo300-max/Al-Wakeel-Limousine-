import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICE_CATEGORIES, MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES, MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES, allocateVehicleForTrip, evaluateVehicleCapacity, calculateTripQuote, getEligibleInternalAssignmentPool, getLocalDateInputValue, hasAdditionalJourneyStops, isValidDateInput, isValidTimeInput, getMinimumBookingNoticeMinutes, isAtLeastMinutesFromNow, isAtLeastMinutesAfter, isAirportLocation, isAirportToAirportRoute, shouldShowAirportFlightFieldsForRoute, normalizeLocationKey, getDailyRentalPackage, buildDailyRentalWhatsAppMessage } from '../src/lib/bookingEngine.ts';
import { evaluateBookingLeg, evaluateBookingTrip, resolveBookingPricingLocations } from '../src/lib/bookingDecision.ts';
import type { ComputedBookingPricingSummary, WhatsAppBookingFormData } from '../src/lib/whatsappBooking.ts';
import { parsePricingRule, parsePricingRules } from '../src/lib/pricingRuleParser.ts';
import { buildCustomerDirectoryProfile, buildDailyRentalBookingRecord, buildTransferBookingRecord } from '../src/lib/bookingRecord.ts';

import { BOOKING_DRAFT_TTL_MS, DRAFT_COORDINATE_FIELDS, isBookingDraftExpiryValid, toPersistedBookingDraft } from '../src/lib/bookingDraft.ts';

import { OFFICIAL_ROUTE_PRICING, STANDARD_JOURNEY_LOCATIONS } from '../src/lib/bookingEngine.ts';
import { resolvePricingEndpointFromLabels } from '../shared/pricing-locations.js';

test('booking draft expiry accepts only finite future deadlines within the six-hour retention window', () => {
  const now = 1_800_000_000_000;
  assert.equal(isBookingDraftExpiryValid(now + BOOKING_DRAFT_TTL_MS, now), true);
  assert.equal(isBookingDraftExpiryValid(now + 1, now), true);
  assert.equal(isBookingDraftExpiryValid(now, now), false);
  assert.equal(isBookingDraftExpiryValid(now - 1, now), false);
  assert.equal(isBookingDraftExpiryValid(now + BOOKING_DRAFT_TTL_MS + 1, now), false);
  assert.equal(isBookingDraftExpiryValid(undefined, now), false);
  assert.equal(isBookingDraftExpiryValid('1800000001000', now), false);
  assert.equal(isBookingDraftExpiryValid(Number.NaN, now), false);
});
test('a stored booking draft keeps the whole trip and drops every coordinate', () => {
  const formData: WhatsAppBookingFormData = {
    tripType: 'استقبال من المطار',
    pickupLocation: 'مطار برج العرب الدولي',
    dropoffLocation: 'سموحة، الإسكندرية',
    pickupCity: 'برج العرب',
    dropoffCity: 'الإسكندرية',
    pickupLatitude: 30.9179,
    pickupLongitude: 29.6962,
    dropoffLatitude: 31.2156,
    dropoffLongitude: 29.9553,
    tripDate: '2026-12-30',
    tripTime: '10:30',
    isSpecialOccasionBooking: false,
    occasionType: '',
    occasionDetails: '',
    airline: 'MS',
    flightNumber: 'MS181',
    hasReturnTrip: true,
    returnDate: '2027-01-02',
    returnTime: '18:00',
    returnPickupLocation: 'سموحة، الإسكندرية',
    returnDropoffLocation: 'مطار برج العرب الدولي',
    returnPickupLatitude: 31.2156,
    returnPickupLongitude: 29.9553,
    returnDropoffLatitude: 30.9179,
    returnDropoffLongitude: 29.6962,
    returnUseDifferentCategory: false,
    returnServiceCategory: null,
    passengersCount: '2',
    luggageCount: '2',
    serviceCategory: 'sedan_comfort',
    fullName: 'محمد',
    phone: '+201000053774',
    consentAccepted: true,
  };

  const stored = toPersistedBookingDraft(formData);
  const storedJson = JSON.stringify(stored);

  for (const coordinateField of DRAFT_COORDINATE_FIELDS) {
    assert.equal(coordinateField in stored, false, `draft stored ${coordinateField}`);
    assert.equal(storedJson.includes(coordinateField), false, `draft JSON stored ${coordinateField}`);
  }

  // Every field the customer has to see again after a reload survives storage.
  for (const key of Object.keys(formData) as Array<keyof WhatsAppBookingFormData>) {
    if ((DRAFT_COORDINATE_FIELDS as readonly string[]).includes(key)) continue;
    assert.deepEqual(
      (stored as unknown as Record<string, unknown>)[key],
      formData[key],
      `draft dropped ${key}`,
    );
  }
});

test('the booking form writes the coordinate-free draft into session storage', () => {
  const source = readFileSync(join(process.cwd(), 'src/components/BookingModal.tsx'), 'utf8');
  assert.match(
    source,
    /sessionStorage\.setItem\(DRAFT_STORAGE_KEY, JSON\.stringify\(\{ formData: toPersistedBookingDraft\(formData\)/,
  );
  assert.doesNotMatch(
    source,
    /sessionStorage\.setItem\(DRAFT_STORAGE_KEY, JSON\.stringify\(\{ formData,/,
  );
});




test('geocoded Sporting Club address resolves to the approved Alexandria–Borg El Arab fare', () => {
  const locations = resolveBookingPricingLocations({
    pickupLocation: 'نادي سبورتنج — شارع بورسعيد، الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'برج العرب',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  });
  const decision = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: locations.outboundOrigin,
      destination: locations.outboundDestination,
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'sedan_comfort',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
    returning: {
      origin: locations.returnOrigin,
      destination: locations.returnDestination,
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'sedan_comfort',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
  });
  assert.equal(decision.outbound.pricingState, 'fixed');
  assert.equal(decision.outbound.priceEgp, 850);

  const premium = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: locations.outboundOrigin,
      destination: locations.outboundDestination,
      passengersCount: 4,
      luggageCount: 2,
      preferredCategory: 'suv_premium',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
    returning: {
      origin: locations.returnOrigin,
      destination: locations.returnDestination,
      passengersCount: 4,
      luggageCount: 2,
      preferredCategory: 'suv_premium',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
  });
  assert.equal(premium.outbound.pricingState, 'fixed');
  assert.equal(premium.outbound.priceEgp, 1200);
});

test('geocoded Alexandria neighborhood address uses verified city metadata for the published Sphinx Premium fare', () => {
  const address = 'باب شرق و وابور المياه — Bab Sharq And Wabour Al Meyah, الإسكندرية, مصر';
  assert.notEqual(normalizeLocationKey(address), 'alexandria');
  const locations = resolveBookingPricingLocations({
    pickupLocation: address,
    dropoffLocation: 'مطار سفنكس الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'الجيزة',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  });
  const decision = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: locations.outboundOrigin,
      destination: locations.outboundDestination,
      passengersCount: 2,
      luggageCount: 4,
      preferredCategory: 'suv_premium',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
    returning: {
      origin: locations.returnOrigin,
      destination: locations.returnDestination,
      passengersCount: 2,
      luggageCount: 4,
      preferredCategory: 'suv_premium',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
  });
  assert.equal(locations.outboundOrigin, 'الإسكندرية');
  assert.equal(decision.outbound.pricingState, 'fixed');
  assert.equal(decision.outbound.priceEgp, 2200);
});

test('manual unverified address does not inherit the city fare without geocoder city metadata', () => {
  const locations = resolveBookingPricingLocations({
    pickupLocation: 'عنوان يدوي غير متحقق',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: '',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  });
  // An address nothing confirmed resolves to no endpoint, so it is quoted
  // instead of inheriting a fare.
  assert.equal(locations.outboundOrigin, '');
});

test('Egypt airport aliases include Alamein DBB/HEAL and trigger airport-specific booking rules', () => {
  assert.equal(normalizeLocationKey('مطار العلمين الدولي (DBB)'), 'el-alamein-airport');
  assert.equal(normalizeLocationKey('DBB'), 'el-alamein-airport');
  assert.equal(normalizeLocationKey('HEAL'), 'el-alamein-airport');
  assert.equal(isAirportLocation('مطار العلمين الدولي (DBB)'), true);
  assert.equal(shouldShowAirportFlightFieldsForRoute('DBB'), true);
  assert.equal(getMinimumBookingNoticeMinutes('الإسكندرية', 'DBB'), 240);
  assert.equal(getMinimumBookingNoticeMinutes('سموحة', 'سيدي جابر'), 120);
  assert.equal(getMinimumBookingNoticeMinutes('الإسكندرية', 'سموحة', 'DBB'), 240);
});

test('direct airport-to-airport transfers are blocked as an invalid route', () => {
  assert.equal(isAirportToAirportRoute('DBB', 'CAI'), true);
  assert.equal(isAirportToAirportRoute('مطار برج العرب الدولي', 'مطار العلمين الدولي (DBB)'), true);
  assert.equal(isAirportToAirportRoute('الإسكندرية', 'DBB'), false);

  const quote = calculateTripQuote({
    origin: 'DBB',
    destination: 'CAI',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules: [],
  });
  assert.equal(quote.valid, false);
  assert.equal(quote.quoteReason, 'airport_to_airport');
  assert.equal(quote.fixedPrice, null);
});

test('Alamein routes remain quote-only until an approved fare is configured', () => {
  const quote = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار العلمين الدولي (DBB)',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules: [],
  });
  assert.equal(quote.valid, true);
  assert.equal(quote.requiresCustomQuote, true);
  assert.equal(quote.fixedPrice, null);
  assert.equal(quote.quoteReason, 'unlisted_route');
});

test('booking notice windows enforce two hours normally and four hours for every airport leg', () => {
  // 10:00 in Cairo is 08:00 UTC in December; the notice is measured in Cairo.
  const now = new Date(Date.UTC(2026, 11, 8, 8, 0, 0));
  assert.equal(isAtLeastMinutesFromNow('2026-12-08', '12:00', 120, now), true);
  assert.equal(isAtLeastMinutesFromNow('2026-12-08', '11:59', 120, now), false);
  assert.equal(isAtLeastMinutesFromNow('2026-12-08', '14:00', 240, now), true);
  assert.equal(isAtLeastMinutesFromNow('2026-12-08', '13:59', 240, now), false);
});

test('return departure must be at least two hours after outbound departure', () => {
  assert.equal(isAtLeastMinutesAfter('2026-12-08', '10:00', '2026-12-08', '12:00', 120), true);
  assert.equal(isAtLeastMinutesAfter('2026-12-08', '10:00', '2026-12-08', '11:59', 120), false);
  assert.equal(isAtLeastMinutesAfter('2026-12-08', '23:00', '2026-12-09', '01:00', 120), true);
  assert.equal(isAtLeastMinutesAfter('2026-12-08', '10:00', '2026-12-08', '09:59', 120), false);
});

test('creates a directory profile for customers who book with anonymous sessions', () => {
  const profile = buildCustomerDirectoryProfile({
    displayName: '  عميل جديد  ',
    phone: '  +201000000000  ',
    email: 'unverified@example.com',
    emailVerified: false,
    updatedAt: '2026-12-06T00:00:00.000Z',
  });

  assert.deepEqual(profile, {
    displayName: 'عميل جديد',
    phone: '+201000000000',
    updatedAt: '2026-12-06T00:00:00.000Z',
  });
});

test('only includes verified account email and keeps profile fields within Firestore rule limits', () => {
  const profile = buildCustomerDirectoryProfile({
    displayName: 'أ'.repeat(100),
    phone: '1'.repeat(50),
    email: ' verified@example.com ',
    emailVerified: true,
    updatedAt: '2026-12-06T00:00:00.000Z',
  });

  assert.equal(profile.displayName.length, 80);
  assert.equal(profile.phone.length, 35);
  assert.equal(profile.email, 'verified@example.com');
  assert.deepEqual(Object.keys(profile).sort(), ['displayName', 'email', 'phone', 'updatedAt']);
});

test('formats the Cairo calendar date, not the device or UTC date', () => {
  // 22:30 UTC on 27 November is already 00:30 on the 28th in Cairo.
  const lateUtc = new Date(Date.UTC(2026, 10, 27, 22, 30));
  assert.equal(getLocalDateInputValue(lateUtc), '2026-11-28');
});

test('pads single-digit months and days for date inputs', () => {
  const midDay = new Date(Date.UTC(2026, 0, 5, 10, 0));
  assert.equal(getLocalDateInputValue(midDay), '2026-01-05');
});

test('Mini Van passenger metadata matches its four-passenger booking limit', () => {
  assert.equal(SERVICE_CATEGORIES.mini_van.maxPassengers, 4);
  const capacity = evaluateVehicleCapacity({ passengersCount: 4, luggageCount: 5, preferredCategory: 'mini_van' });
  assert.equal(capacity.categorySpecs.mini_van.maxPassengers, 4);
  assert.equal(capacity.categorySpecs.mini_van.allowed, true);
  const fivePassengers = evaluateVehicleCapacity({ passengersCount: 5, luggageCount: 1 });
  assert.equal(fivePassengers.categorySpecs.mini_van.allowed, false);
  assert.equal(fivePassengers.categorySpecs.mini_van.maxPassengers, 4);
});

test('approved vehicle categories stay separate and follow the exact capacity matrix', () => {
  const threePassengersThreeBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 3 });
  assert.equal(threePassengersThreeBags.effectiveCategory, 'sedan_comfort');
  assert.ok(threePassengersThreeBags.allowedCategories.includes('sedan_comfort'));
  assert.ok(threePassengersThreeBags.allowedCategories.includes('mini_van'));
  assert.ok(threePassengersThreeBags.allowedCategories.includes('mini_van_premium'));
  assert.ok(threePassengersThreeBags.allowedCategories.includes('van'));

  const threePassengersFourBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 4 });
  assert.equal(threePassengersFourBags.effectiveCategory, 'suv_premium');
  assert.deepEqual(threePassengersFourBags.allowedCategories, ['suv_premium', 'mini_van', 'mini_van_premium', 'van']);
  assert.equal(threePassengersFourBags.representativeVehicleId, 'soueast-s07');
  const preferredSuvWithFourBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 4,
    preferredCategory: 'suv_premium',
  });
  assert.equal(preferredSuvWithFourBags.effectiveCategory, 'suv_premium');
  assert.equal(preferredSuvWithFourBags.representativeVehicleId, 'soueast-s07');

  const threePassengersFiveBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 5 });
  assert.equal(threePassengersFiveBags.effectiveCategory, 'mini_van');
  assert.ok(threePassengersFiveBags.allowedCategories.includes('mini_van_premium'));

  const threePassengersSixBags = allocateVehicleForTrip({ passengersCount: 3, luggageCount: 6 });
  assert.equal(threePassengersSixBags.effectiveCategory, 'van');
  assert.equal(threePassengersSixBags.representativeVehicleId, 'toyota-hiace-m55');

  const fourPassengersOneBag = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 1 });
  assert.equal(fourPassengersOneBag.effectiveCategory, 'suv_premium');
  assert.deepEqual(fourPassengersOneBag.allowedCategories, ['suv_premium', 'mini_van', 'van']);
  assert.equal(fourPassengersOneBag.representativeVehicleId, 'soueast-s07');

  const fourPassengersThreeBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 3 });
  assert.equal(fourPassengersThreeBags.effectiveCategory, 'suv_premium');
  assert.deepEqual(fourPassengersThreeBags.allowedCategories, ['suv_premium', 'mini_van', 'van']);

  const fourPassengersFourBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 4 });
  assert.equal(fourPassengersFourBags.effectiveCategory, 'mini_van');
  assert.deepEqual(fourPassengersFourBags.allowedCategories, ['mini_van', 'van']);

  const fivePassengersOneBag = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1 });
  assert.equal(fivePassengersOneBag.effectiveCategory, 'suv_premium');
  assert.ok(!fivePassengersOneBag.allowedCategories.includes('mini_van'));
  assert.ok(fivePassengersOneBag.allowedCategories.includes('van'));
  assert.ok(fivePassengersOneBag.allowedCategories.includes('mini_van_premium'));

  const sixPassengersNoBags = allocateVehicleForTrip({ passengersCount: 6, luggageCount: 0 });
  assert.equal(sixPassengersNoBags.effectiveCategory, 'van');

  const tenPassengersTenBags = allocateVehicleForTrip({ passengersCount: 10, luggageCount: 10 });
  assert.equal(tenPassengersTenBags.effectiveCategory, 'van');

  const elevenPassengers = allocateVehicleForTrip({ passengersCount: 11, luggageCount: 0 });
  assert.equal(elevenPassengers.exceedsStandardVehicles, true);
  assert.deepEqual(elevenPassengers.allowedCategories, []);
});

test('Jetour X70 is registered in the internal fleet without inventing a model year or image', () => {
  // Read the catalogue as source text: importing it would eagerly load WebP assets in Node.
  const fleetSource = readFileSync(join(process.cwd(), 'src/data/verifiedFleet.ts'), 'utf8');
  const jetourEntry = fleetSource.match(/\{\s*id: 'jetour-x70',[\s\S]*?\n  \},/);
  assert.ok(jetourEntry, 'Jetour X70 must have a verified-fleet catalogue entry');
  assert.match(jetourEntry[0], /modelYear: null/);
  assert.match(jetourEntry[0], /nameEn: 'Jetour X70'/);
  assert.match(jetourEntry[0], /colorLabelAr: 'أسود'/);
  assert.match(jetourEntry[0], /passengers: 3/);
  assert.match(jetourEntry[0], /luggage: 4/);
  assert.match(jetourEntry[0], /imageUrl: ''/);
  assert.match(jetourEntry[0], /لم تُعتمد بعد/);
});

test('admin assignment pool filters Premium SUV models by the approved vehicle-specific capacity', () => {
  const threePassengersFourBags = getEligibleInternalAssignmentPool('suv_premium', 3, 4);
  assert.deepEqual(threePassengersFourBags, ['Soueast S07 2027', 'Jetour X70']);

  const fourPassengersThreeBags = getEligibleInternalAssignmentPool('suv_premium', 4, 3);
  assert.deepEqual(fourPassengersThreeBags, ['Soueast S07 2027']);

  const threePassengersThreeBags = getEligibleInternalAssignmentPool('suv_premium', 3, 3);
  assert.ok(threePassengersThreeBags.includes('Hyundai Tucson 2026'));
  assert.ok(threePassengersThreeBags.includes('Kia Sportage 2026'));

  assert.deepEqual(
    getEligibleInternalAssignmentPool('mini_van', 3, 5),
    ['Mitsubishi Xpander 2027']
  );
  assert.deepEqual(
    getEligibleInternalAssignmentPool('van', 7, 10),
    ['Toyota Hiace M55 2027']
  );
  assert.deepEqual(getEligibleInternalAssignmentPool('sedan_comfort', 3, 4), []);
  assert.deepEqual(getEligibleInternalAssignmentPool('mini_van', 4, 1), ['Mitsubishi Xpander 2027']);
  assert.deepEqual(getEligibleInternalAssignmentPool('van', 3, 2), ['Toyota Hiace M55 2027']);
});

test('Premium Mini Van uses Carnival capacity and does not inherit Hiace capacity', () => {
  const eligibleThreeAndFive = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 5,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(eligibleThreeAndFive.effectiveCategory, 'mini_van_premium');
  assert.equal(eligibleThreeAndFive.representativeVehicleId, 'kia-carnival');

  const eligibleFiveAndOne = allocateVehicleForTrip({
    passengersCount: 5,
    luggageCount: 1,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(eligibleFiveAndOne.effectiveCategory, 'mini_van_premium');

  const fourPassengers = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 1,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(fourPassengers.effectiveCategory, 'van');
  assert.ok(!fourPassengers.allowedCategories.includes('mini_van_premium'));

  const sixBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 6,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(sixBags.effectiveCategory, 'van');
  assert.ok(!sixBags.allowedCategories.includes('mini_van_premium'));

  // Preserve the Van escalation when passenger and luggage inputs are edited separately.
  const afterPassengerEdit = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 0,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(afterPassengerEdit.effectiveCategory, 'van');

  const afterLuggageEdit = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 1,
    preferredCategory: afterPassengerEdit.effectiveCategory,
  });
  assert.equal(afterLuggageEdit.effectiveCategory, 'van');
  assert.ok(afterLuggageEdit.allowedCategories.includes('van'));
});


const baseTransferForm = (): WhatsAppBookingFormData => ({
  tripType: 'توصيل إلى المطار',
  pickupLocation: 'الإسكندرية',
  dropoffLocation: 'مطار برج العرب الدولي',
  tripDate: '2026-12-01',
  tripTime: '10:00',
  isSpecialOccasionBooking: false,
  occasionType: '',
  occasionDetails: '',
  airline: '',
  flightNumber: '',
  hasReturnTrip: true,
  returnDate: '2026-12-05',
  returnTime: '18:30',
  returnPickupLocation: 'مطار برج العرب الدولي',
  returnDropoffLocation: 'الإسكندرية',
  returnUseDifferentCategory: false,
  returnServiceCategory: null,
  passengersCount: '2',
  luggageCount: '1',
  serviceCategory: 'sedan_comfort',
  fullName: 'Test Customer',
  phone: '+201000000000',
});

const pricingRules = [
  {
    id: 'outbound-route',
    serviceId: 'transfer-booking',
    vehicleCategoryId: 'sedan_comfort',
    routeName: 'Alexandria to Borg El Arab',
    baseRate: 0,
    notes: '',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    sedanPrice: 500,
    bidirectional: false,
  },
  {
    id: 'return-route',
    serviceId: 'transfer-booking',
    vehicleCategoryId: 'sedan_comfort',
    routeName: 'Borg El Arab to Alexandria',
    baseRate: 0,
    notes: '',
    origin: 'مطار برج العرب الدولي',
    destination: 'الإسكندرية',
    sedanPrice: 650,
    bidirectional: false,
  },
];

test('additional stops are detected for quote-safe multi-stop pricing', () => {
  assert.equal(hasAdditionalJourneyStops([]), false);
  assert.equal(hasAdditionalJourneyStops(['', '   ']), false);
  assert.equal(hasAdditionalJourneyStops(['سموحة', 'سان ستيفانو']), true);
});

test('independent outbound and return categories resolve their own configured fares', () => {
  const categoryRules = pricingRules.map((rule) => ({
    ...rule,
    suvPrice: rule.origin === 'مطار برج العرب الدولي' ? 1100 : 900,
  }));
  const outbound = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules: categoryRules,
  });
  const returning = calculateTripQuote({
    origin: 'مطار برج العرب الدولي',
    destination: 'الإسكندرية',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'suv_premium',
    pricingRules: categoryRules,
  });

  assert.equal(outbound.fixedPrice, 500);
  assert.equal(returning.fixedPrice, 1100);
  assert.equal(outbound.fixedPrice! + returning.fixedPrice!, 1600);
});

test('calculates outbound and return prices independently for their own routes', () => {
  const form = baseTransferForm();
  const outbound = calculateTripQuote({
    origin: form.pickupLocation,
    destination: form.dropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  const returning = calculateTripQuote({
    origin: form.returnPickupLocation,
    destination: form.returnDropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  assert.equal(outbound.fixedPrice, 500);
  assert.equal(returning.fixedPrice, 650);
  assert.equal(outbound.fixedPrice! + returning.fixedPrice!, 1150);
});

test('unapproved official-route van categories require a quote instead of inventing a tariff', () => {
  const miniVan = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    passengersCount: 3,
    luggageCount: 5,
    serviceCategory: 'mini_van',
    pricingRules: [],
  });
  const premiumMiniVan = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    passengersCount: 3,
    luggageCount: 5,
    serviceCategory: 'mini_van_premium',
    pricingRules: [],
  });
  const van = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    passengersCount: 6,
    luggageCount: 0,
    serviceCategory: 'van',
    pricingRules: [],
  });
  for (const quote of [miniVan, premiumMiniVan, van]) {
    assert.equal(quote.fixedPrice, null);
    assert.equal(quote.requiresCustomQuote, true);
  }
});

test('an explicit direct route price takes precedence over an earlier bidirectional reverse rule', () => {
  const reverseFirst = [
    { ...pricingRules[1], bidirectional: true },
    { ...pricingRules[0], bidirectional: false },
  ];
  const direct = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules: reverseFirst,
  });
  assert.equal(direct.fixedPrice, 500);
  assert.equal(direct.matchedRuleId, 'outbound-route');
});

test('an unlisted return route requires a quote while outbound remains priced', () => {
  const form = baseTransferForm();
  const outbound = calculateTripQuote({
    origin: form.pickupLocation,
    destination: form.dropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  const returning = calculateTripQuote({
    origin: form.returnPickupLocation,
    destination: 'وجهة غير مسجلة',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  assert.equal(outbound.fixedPrice, 500);
  assert.equal(returning.fixedPrice, null);
  assert.equal(returning.requiresCustomQuote, true);
});

test('stores return trip as structured booking fields and retains a readable legacy note', () => {
  const form = baseTransferForm();
  form.airline = 'Air Cairo';
  form.flightNumber = 'SM456';
  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: { effectiveCategory: 'sedan_comfort' },
    returnAllocation: { effectiveCategory: 'sedan_comfort' },
    outboundPriceEgp: 500,
    returnPriceEgp: 650,
    totalPriceEgp: 1150,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-28T12:00:00.000Z');
  assert.equal(record.hasReturnTrip, true);
  assert.equal(record.returnPickupLocation, 'مطار برج العرب الدولي');
  assert.equal(record.returnDropoffLocation, 'الإسكندرية');
  assert.equal(record.tripType, 'توصيل إلى المطار');
  assert.equal(record.airline, 'Air Cairo');
  assert.equal(record.flightNumber, 'SM456');
  assert.equal('actualArrivalTime' in record, false);
  assert.equal(record.returnPickupDateTime, '2026-12-05T18:30');
  assert.equal(record.outboundPrice, 500);
  assert.equal(record.outboundPricingType, 'fixed');
  assert.equal(record.returnPrice, 650);
  assert.equal(record.returnPricingType, 'fixed');
  assert.equal('returnEstimatedPrice' in record, false);
  assert.equal(record.returnPricingType, 'fixed');
  assert.match(record.notes, /رحلة عودة/);
});

test('does not misrepresent outbound-only amount as aggregate estimate when return requires a quote', () => {
  const form = baseTransferForm();
  form.hasReturnTrip = true;
  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: { effectiveCategory: 'sedan_comfort' },
    returnAllocation: { effectiveCategory: 'sedan_comfort' },
    outboundPriceEgp: 500,
    returnPriceEgp: null,
    totalPriceEgp: null,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-28T12:00:00.000Z');
  assert.equal(record.outboundPrice, 500);
  assert.equal(record.outboundPricingType, 'fixed');
  assert.equal(record.estimatedPrice, null);
  assert.equal(record.pricingType, 'quote_required');
  assert.equal(record.returnPricingType, 'quote_required');
});

test('does not emit return-leg fields for a one-way booking', () => {
  const form = baseTransferForm();
  form.hasReturnTrip = false;
  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: { effectiveCategory: 'sedan_comfort' },
    returnAllocation: { effectiveCategory: 'sedan_comfort' },
    outboundPriceEgp: 500,
    returnPriceEgp: null,
    totalPriceEgp: 500,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-28T12:00:00.000Z');
  assert.equal(record.hasReturnTrip, false);
  assert.equal('returnPickupLocation' in record, false);
});

test('stores distinct legacy vehicle category IDs for all five service categories', () => {
  const cases = [
    { category: 'sedan_comfort', passengers: 2, bags: 1, legacyId: 'sedan-luxury' },
    { category: 'suv_premium', passengers: 3, bags: 4, legacyId: 'vip-suv' },
    { category: 'mini_van', passengers: 3, bags: 5, legacyId: 'family-van' },
    { category: 'mini_van_premium', passengers: 3, bags: 5, legacyId: 'premium-minivan' },
    { category: 'van', passengers: 7, bags: 6, legacyId: 'hiace-van' },
  ] as const;

  for (const item of cases) {
    const form = baseTransferForm();
    form.hasReturnTrip = false;
    form.passengersCount = String(item.passengers);
    form.luggageCount = String(item.bags);
    form.serviceCategory = item.category;
    const summary = {
      passengersCount: item.passengers,
      luggageCount: item.bags,
      outboundAllocation: { effectiveCategory: item.category },
      outboundPriceEgp: null,
      returnPriceEgp: null,
      totalPriceEgp: null,
    } as unknown as ComputedBookingPricingSummary;
    const record = buildTransferBookingRecord(
      form,
      summary,
      'customer-uid',
      '',
      '2026-11-30T12:00:00.000Z'
    );
    assert.equal(record.serviceCategory, item.category);
    assert.equal(record.vehicleCategoryId, item.legacyId);
  }
});

test('stores Hiace Van with its own legacy category ID and quote-required pricing', () => {
  const form = baseTransferForm();
  form.hasReturnTrip = false;
  form.passengersCount = '7';
  form.luggageCount = '6';
  form.serviceCategory = 'van';
  const summary = {
    passengersCount: 7,
    luggageCount: 6,
    outboundAllocation: { effectiveCategory: 'van' },
    outboundPriceEgp: null,
    returnPriceEgp: null,
    totalPriceEgp: null,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-30T12:00:00.000Z');
  assert.equal(record.serviceCategory, 'van');
  assert.equal(record.vehicleCategoryId, 'hiace-van');
  assert.equal(record.pricingType, 'quote_required');
});

test('Van is priced only when an explicit Van route price exists', () => {
  const unpriced = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 7,
    luggageCount: 6,
    serviceCategory: 'van',
    pricingRules,
  });
  assert.equal(unpriced.fixedPrice, null);
  assert.equal(unpriced.requiresCustomQuote, true);
  assert.equal(unpriced.quoteReason, 'van_unconfigured');

  const priced = calculateTripQuote({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 7,
    luggageCount: 6,
    serviceCategory: 'van',
    pricingRules: [{ ...pricingRules[0], vanPrice: 2400 }],
  });
  assert.equal(priced.fixedPrice, 2400);
  assert.equal(priced.requiresCustomQuote, false);
});



test('strictly validates real calendar dates and 24-hour times', () => {
  assert.equal(isValidDateInput('2026-02-28'), true);
  assert.equal(isValidDateInput('2026-02-29'), false);
  assert.equal(isValidDateInput('2026-02-30'), false);
  assert.equal(isValidDateInput('2026-13-01'), false);
  assert.equal(isValidTimeInput('23:59'), true);
  assert.equal(isValidTimeInput('12:99'), false);
  assert.equal(isValidTimeInput('24:00'), false);
});


test('booking-leg decision reports fixed provided-rule-set pricing with explicit provenance', () => {
  const decision = evaluateBookingLeg({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
    pricingRules,
  });

  assert.equal(decision.pricingState, 'fixed');
  assert.equal(decision.priceEgp, 500);
  assert.equal(decision.pricingSource, 'provided_rules');
  assert.equal(decision.requiresPriceReview, false);
});

test('booking-leg decision labels the approved fallback separately from caller-provided rules', () => {
  const decision = evaluateBookingLeg({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
    pricingRules: [],
  });

  assert.equal(decision.pricingState, 'fixed');
  assert.equal(decision.priceEgp, 850);
  assert.equal(decision.pricingSource, 'approved_code_fallback');
});

test('booking-leg decision never turns an unconfigured category or extra stops into a fixed fare', () => {
  const unconfigured = evaluateBookingLeg({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 3,
    luggageCount: 5,
    preferredCategory: 'mini_van',
    pricingRules,
  });
  assert.equal(unconfigured.pricingState, 'quote_required');
  assert.equal(unconfigured.priceEgp, null);
  assert.equal(unconfigured.pricingSource, null);

  const extraStops = evaluateBookingLeg({
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
    pricingRules,
    additionalStops: ['سموحة'],
  });
  assert.equal(extraStops.quote?.fixedPrice, 500);
  assert.equal(extraStops.pricingState, 'quote_required');
  assert.equal(extraStops.priceEgp, null);
  assert.equal(extraStops.pricingSource, null);
});

test('unlisted routes with a supplied pricing snapshot never claim a fixed fare source', () => {
  const decision = evaluateBookingLeg({
    origin: 'القاهرة',
    destination: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
    pricingRules,
  });

  assert.equal(decision.pricingState, 'quote_required');
  assert.equal(decision.priceEgp, null);
  assert.equal(decision.pricingSource, null);
});

test('booking-leg decision distinguishes invalid routes from quote-required routes', () => {
  const decision = evaluateBookingLeg({
    origin: 'الإسكندرية',
    destination: 'الإسكندرية',
    passengersCount: 2,
    luggageCount: 1,
    preferredCategory: 'sedan_comfort',
    pricingRules,
  });

  assert.equal(decision.pricingState, 'invalid');
  assert.equal(decision.priceEgp, null);
  assert.equal(decision.pricingSource, null);
});

test('trip decision resolves return route and category independently and aggregates only fixed fares', () => {
  const rules = pricingRules.map((rule) => ({
    ...rule,
    suvPrice: rule.origin === 'مطار برج العرب الدولي' ? 1100 : 900,
  }));
  const decision = evaluateBookingTrip({
    hasReturnTrip: true,
    outbound: {
      origin: 'الإسكندرية',
      destination: 'مطار برج العرب الدولي',
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'sedan_comfort',
      pricingRules: rules,
    },
    returning: {
      origin: 'مطار برج العرب الدولي',
      destination: 'الإسكندرية',
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'suv_premium',
      pricingRules: rules,
    },
  });

  assert.equal(decision.outbound.priceEgp, 500);
  assert.equal(decision.returning.priceEgp, 1100);
  assert.equal(decision.totalPriceEgp, 1600);
  assert.equal(decision.outbound.pricingState, 'fixed');
  assert.equal(decision.returning.pricingState, 'fixed');
  assert.equal(decision.outbound.pricingSource, 'provided_rules');
  assert.equal(decision.returning.pricingSource, 'provided_rules');
});

test('return leg inherits the resolved outbound category, not an ineligible raw preference', () => {
  const rules = pricingRules.map((rule) => ({
    ...rule,
    suvPrice: rule.origin === 'مطار برج العرب الدولي' ? 1100 : 900,
  }));
  const decision = evaluateBookingTrip({
    hasReturnTrip: true,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: 'الإسكندرية',
      destination: 'مطار برج العرب الدولي',
      passengersCount: 4,
      luggageCount: 2,
      preferredCategory: 'sedan_comfort',
      pricingRules: rules,
    },
    returning: {
      origin: 'مطار برج العرب الدولي',
      destination: 'الإسكندرية',
      passengersCount: 4,
      luggageCount: 2,
      preferredCategory: 'sedan_comfort',
      pricingRules: rules,
    },
  });

  assert.equal(decision.outbound.capacity.effectiveCategory, 'suv_premium');
  assert.equal(decision.returning.capacity.effectiveCategory, 'suv_premium');
  assert.equal(decision.returning.priceEgp, 1100);
});

test('one-way trip decision marks return pricing as not applicable', () => {
  const decision = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: 'الإسكندرية',
      destination: 'مطار برج العرب الدولي',
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'sedan_comfort',
      pricingRules,
    },
    returning: {
      origin: '',
      destination: '',
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: null,
      pricingRules,
    },
  });

  assert.equal(decision.outbound.priceEgp, 500);
  assert.equal(decision.totalPriceEgp, 500);
  assert.equal(decision.returning.quote, null);
  assert.equal(decision.returning.pricingState, 'not_applicable');
  assert.equal(decision.returning.pricingSource, null);
});


test('pricing-rule parser accepts complete route records and uses the Firestore document ID', () => {
  const parsed = parsePricingRule({
    serviceId: 'transfer-booking',
    vehicleCategoryId: 'sedan-luxury',
    routeName: 'Alexandria to Borg El Arab',
    origin: ' الإسكندرية ',
    destination: ' مطار برج العرب الدولي ',
    baseRate: 500,
    notes: ' approved ',
    sedanPrice: 500,
    suvPrice: 1200,
    isActive: false,
    bidirectional: true,
  }, 'firestore-route-1');

  assert.ok(parsed);
  assert.equal(parsed.id, 'firestore-route-1');
  assert.equal(parsed.origin, 'الإسكندرية');
  assert.equal(parsed.destination, 'مطار برج العرب الدولي');
  assert.equal(parsed.sedanPrice, 500);
  assert.equal(parsed.suvPrice, 1200);
  assert.equal(parsed.isActive, false);
  assert.equal(parsed.bidirectional, true);
});

test('pricing-rule parser rejects documents without stable route endpoints', () => {
  assert.equal(parsePricingRule({ id: 'missing-destination', origin: 'الإسكندرية' }), null);
  assert.equal(parsePricingRule(null), null);
  assert.deepEqual(parsePricingRules({ not: 'an array' }), []);
});

test('pricing-rule parser converts malformed fares to quote-required null values', () => {
  const parsed = parsePricingRule({
    id: 'malformed-prices',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    sedanPrice: '850',
    suvPrice: -1200,
    miniVanPrice: Number.NaN,
    miniVanPremiumPrice: 0,
    vanPrice: 2400,
    baseRate: Number.POSITIVE_INFINITY,
    isActive: 'false',
    bidirectional: 'true',
  });

  assert.ok(parsed);
  assert.equal(parsed.sedanPrice, null);
  assert.equal(parsed.suvPrice, null);
  assert.equal(parsed.miniVanPrice, null);
  assert.equal(parsed.miniVanPremiumPrice, null);
  assert.equal(parsed.vanPrice, 2400);
  assert.equal(parsed.baseRate, 0);
  assert.equal(parsed.isActive, false);
  assert.equal(parsed.bidirectional, false);
});


test('computed trip decision and persisted transfer record share the same quote-safe leg amounts', () => {
  const form = baseTransferForm();
  const rules = [pricingRules[0]];
  const decision = evaluateBookingTrip({
    hasReturnTrip: true,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: form.pickupLocation,
      destination: form.dropoffLocation,
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: 'sedan_comfort',
      pricingRules: rules,
    },
    returning: {
      origin: form.returnPickupLocation,
      destination: form.returnDropoffLocation,
      passengersCount: 2,
      luggageCount: 1,
      preferredCategory: null,
      pricingRules: rules,
    },
  });

  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: decision.outbound.capacity.allocation,
    returnAllocation: decision.returning.capacity.allocation,
    outboundPriceEgp: decision.outbound.priceEgp,
    returnPriceEgp: decision.returning.priceEgp,
    totalPriceEgp: decision.totalPriceEgp,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(
    form,
    summary,
    'customer-uid',
    '',
    '2026-12-08T12:00:00.000Z'
  );

  assert.equal(decision.outbound.priceEgp, 500);
  assert.equal(decision.returning.pricingState, 'quote_required');
  assert.equal(decision.totalPriceEgp, null);
  assert.equal(record.outboundPrice, decision.outbound.priceEgp);
  assert.equal(record.returnPrice, decision.returning.priceEgp);
  assert.equal(record.estimatedPrice, null);
  assert.equal(record.pricingType, 'quote_required');
  assert.equal(record.outboundPricingType, 'fixed');
  assert.equal(record.returnPricingType, 'quote_required');
});


test('daily rental package quote, WhatsApp message, and persisted booking use the same approved package', () => {
  const pkg = getDailyRentalPackage('daily-rental-12h');
  const record = buildDailyRentalBookingRecord({
    customerId: 'customer-uid',
    customerName: 'Daily Customer',
    customerPhone: '+201000000000',
    customerEmail: '',
    pkg,
    usageDate: '2026-12-20',
    startTime: '09:30',
    notes: 'ملاحظات اليوم',
    createdAt: '2026-12-08T12:00:00.000Z',
  });
  const message = buildDailyRentalWhatsAppMessage({
    customerName: 'Daily Customer',
    customerPhone: '+201000000000',
    pkg,
    usageDate: '2026-12-20',
    startTime: '09:30',
    notes: 'ملاحظات اليوم',
  });

  assert.equal(pkg.priceEgp, 3600);
  assert.equal(pkg.maxHours, 12);
  assert.equal(pkg.maxKm, 150);
  assert.equal(record.estimatedPrice, pkg.priceEgp);
  assert.equal(record.serviceName, `تأجير يومي - ${pkg.titleAr}`);
  assert.equal(record.pricingType, 'fixed');
  assert.equal(record.pickupDateTime, '2026-12-20T09:30');
  assert.match(message, /سعر الباقة: 3,600 ج\.م/);
  assert.match(message, /حتى 12 ساعة/);
  assert.match(message, /حتى 150 كم/);
});

test('the WhatsApp booking message keeps the approved wording and WhatsApp-legal markup', () => {
  const source = readFileSync(join(process.cwd(), 'src/lib/whatsappBooking.ts'), 'utf8');
  // Comments are stripped first: JSDoc openers are not message text.
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\*\*/.test(withoutComments), 'WhatsApp renders single asterisks as bold; double asterisks show literally');
  // The brand line is composed from COMPANY_SHORT_NAME_AR, not written literally.
  assert.ok(source.includes("'*' + COMPANY_SHORT_NAME_AR + '*'"), 'the message must open with the short brand name in bold');
  for (const anchor of [
    'رقم الطلب: ',
    '*بيانات العميل*',
    '*رحلة الذهاب*',
    '*رحلة العودة*',
    '*الحساب*',
    'العنوان التفصيلي (الشارع/المبنى) نأكده معك على واتساب قبل الرحلة.',
    'بانتظار تأكيدكم لاعتماد الحجز، وسيتواصل معكم فريق المكتب.',
    '*رحلة تليق بوجهتك.*',
  ]) {
    assert.ok(source.includes(anchor), 'message anchor missing: ' + anchor);
  }
  assert.ok(!source.includes('YOUR JOURNEY') && !source.includes('FLIGHT DETAILS'), 'English section headers must not return');
});

test('the town of Borg El Arab is no longer the airport', () => {
  assert.equal(normalizeLocationKey('برج العرب'), 'برج العرب');
  assert.equal(isAirportLocation('برج العرب'), false);
  assert.equal(isAirportToAirportRoute('برج العرب', 'مطار القاهرة الدولي'), false);
  assert.equal(isAirportLocation('برج العرب الجديدة'), false);
});

test('every explicit airport form still resolves to the airport', () => {
  for (const value of [
    'مطار برج العرب الدولي',
    'مطار برج العرب',
    'Borg El Arab Airport',
    'Borg El Arab International Airport',
    'HBE',
  ]) {
    assert.equal(normalizeLocationKey(value), 'borg-el-arab-airport', value);
    assert.equal(isAirportLocation(value), true, value);
  }
  assert.equal(isAirportToAirportRoute('مطار برج العرب الدولي', 'مطار القاهرة الدولي'), true);
  assert.equal(isAirportToAirportRoute('مطار برج العرب الدولي', 'برج العرب'), false);
});

test('the town keeps the standard booking notice instead of the airport one', () => {
  assert.equal(getMinimumBookingNoticeMinutes('برج العرب'), MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES);
  assert.equal(getMinimumBookingNoticeMinutes('مطار برج العرب الدولي'), MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES);
});

test('the client and the booking server agree on the Borg El Arab town and airport', async () => {
  const server = await import('../workers/booking-reminders/booking-pricing.js');
  const shared = [
    'برج العرب',
    'مطار برج العرب الدولي',
    'مطار برج العرب',
    'Borg El Arab Airport',
    'HBE',
    'الإسكندرية',
    'مطار القاهرة الدولي',
  ];
  for (const value of shared) {
    assert.equal(normalizeLocationKey(value), server.normalizeServerLocation(value), value);
  }
  assert.equal(server.normalizeServerLocation('برج العرب'), 'برج العرب');
});

test('the premium capacity wording states every approved combination', () => {
  const source = readFileSync(new URL('../src/lib/bookingEngine.ts', import.meta.url), 'utf8');
  const premiumLine = source.split('\n').find((line) => line.includes("unavailable('suv_premium'"));
  assert.ok(premiumLine, 'the premium capacity reason must exist');
  assert.match(premiumLine!, /3 ركاب و4 حقائب/);
  assert.match(premiumLine!, /4 ركاب و1–3 حقائب/);
  assert.match(premiumLine!, /5 ركاب وحقيبة واحدة/);
  // The wording change must not move the capacity limits themselves.
  assert.match(source, /suv_premium: \{[\s\S]*?maxPassengers: 5,\s*\n\s*maxLuggage: 4,/);
});

test('a named terminal is the same priced airport as the airport itself', () => {
  const expected: Array<[string, string]> = [
    ['مطار القاهرة الدولي - مبنى 3', 'cairo-airport'],
    ['مطار القاهرة الدولى مبنى 3', 'cairo-airport'],
    ['مطار القاهرة مبنى 1', 'cairo-airport'],
    ['مطار القاهرة الدولى - مبنى ٣', 'cairo-airport'],
    ['Cairo Airport Terminal 2', 'cairo-airport'],
    ['مطار برج العرب الدولى', 'borg-el-arab-airport'],
    ['مطار برج العرب الدولى - مبنى 1', 'borg-el-arab-airport'],
  ];
  for (const [value, key] of expected) {
    assert.equal(normalizeLocationKey(value), key, value);
    assert.equal(isAirportLocation(value), true, value);
  }
  // The town and the airport road are still neither the airport nor a terminal.
  assert.equal(normalizeLocationKey('برج العرب'), 'برج العرب');
  assert.equal(normalizeLocationKey('طريق المطار'), 'طريق المطار');
});

test('the client and the booking server agree on a named terminal', async () => {
  const server = await import('../workers/booking-reminders/booking-pricing.js');
  for (const value of [
    'مطار القاهرة الدولي - مبنى 3',
    'مطار القاهرة الدولى مبنى 3',
    'Cairo Airport Terminal 2',
    'مطار برج العرب الدولى',
  ]) {
    assert.equal(normalizeLocationKey(value), server.normalizeServerLocation(value), value);
  }
  assert.equal(server.normalizeServerLocation('مطار القاهرة الدولى مبنى 3'), 'cairo-airport');
});

// The building a Cairo ticket names is a choice in the airport list, and it is
// still Cairo airport for the fare.
test('the Cairo terminals are airport choices and keep the airport fare', async () => {
  const terminals = [
    'مطار القاهرة الدولي - مبنى 1',
    'مطار القاهرة الدولي - مبنى 2',
    'مطار القاهرة الدولي - مبنى 3',
  ];
  for (const label of terminals) {
    const option = STANDARD_JOURNEY_LOCATIONS.find((location) => location.labelAr === label);
    assert.ok(option, `${label} must be in the airport list`);
    assert.equal(option.isAirport, true, label);
    assert.equal(resolvePricingEndpointFromLabels({ label, city: 'الإسكندرية' }).endpoint, 'مطار القاهرة الدولي', label);
  }
});
