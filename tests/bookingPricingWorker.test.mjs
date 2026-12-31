import test from "node:test";
import { normalizeGeocodedCity, resolveTrustedBookingLocation } from "../workers/booking-reminders/worker.js";
import assert from "node:assert/strict";
import {
  allocateServerVehicle,
  calculateServerDailyRentalPricing,
  calculateServerTransferPricing,
  decodeFirestoreDocument,
  normalizeServerLocation,
} from "../workers/booking-reminders/booking-pricing.js";

const rules = [
  {
    id: "alex-borg-live",
    origin: "الإسكندرية",
    destination: "مطار برج العرب الدولي",
    sedanPrice: 850,
    suvPrice: 1200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
  {
    id: "alex-cairo-live",
    origin: "الإسكندرية",
    destination: "مطار القاهرة الدولي",
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
  {
    id: "alex-sphinx-live",
    origin: "الإسكندرية",
    destination: "مطار سفنكس الدولي",
    sedanPrice: 1850,
    suvPrice: 2200,
    miniVanPrice: null,
    miniVanPremiumPrice: null,
    vanPrice: null,
    isActive: true,
    bidirectional: true,
  },
];

test("server pricing normalizes the approved Egyptian city and airport aliases", () => {
  assert.equal(normalizeServerLocation("الاسكندرية"), "alexandria");
  assert.equal(normalizeServerLocation("مطار برج العرب"), "borg-el-arab-airport");
  assert.equal(normalizeServerLocation("  الإسكندرية   "), "alexandria");
});

test("server does not trust an Alexandria label typed into an unverified address", () => {
  const address = "باب شرق و وابور المياه — Bab Sharq And Wabour Al Meyah, الإسكندرية, مصر";
  assert.notEqual(normalizeServerLocation(address), "alexandria");
  const result = calculateServerTransferPricing({
    pickupLocation: address,
    dropoffLocation: "مطار سفنكس الدولي",
    passengersCount: 2,
    luggageCount: 4,
    serviceCategory: "suv_premium",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, null);
  assert.equal(result.outboundPricingType, "quote_required");
});

test("server applies the published Sphinx Premium fare when the verified geocoder city is supplied", () => {
  const address = "باب شرق و وابور المياه — Bab Sharq And Wabour Al Meyah, الإسكندرية, مصر";
  const result = calculateServerTransferPricing({
    pickupLocation: address,
    resolvedPickupCity: "الإسكندرية",
    dropoffLocation: "مطار سفنكس الدولي",
    passengersCount: 2,
    luggageCount: 4,
    serviceCategory: "suv_premium",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, 2200);
  assert.equal(result.totalPriceEgp, 2200);
  assert.equal(result.outboundPricingType, "fixed");
});

test("server capacity allocation preserves the approved passenger and luggage matrix", () => {
  assert.equal(allocateServerVehicle(3, 4).effectiveCategory, "suv_premium");
  assert.equal(allocateServerVehicle(4, 2).effectiveCategory, "suv_premium");
  assert.equal(allocateServerVehicle(3, 5).effectiveCategory, "mini_van");
  assert.equal(allocateServerVehicle(4, 2, "mini_van_premium").effectiveCategory, "van");
  assert.equal(allocateServerVehicle(11, 1).exceedsStandardVehicles, true);
});

test("server computes the approved Alexandria to Borg El Arab sedan and premium fares", () => {
  const sedan = calculateServerTransferPricing({
    pickupLocation: "نادي سبورتنج - شارع بورسعيد",
    resolvedPickupCity: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: false,
  }, rules);
  assert.equal(sedan.outboundPriceEgp, 850);
  assert.equal(sedan.totalPriceEgp, 850);
  assert.equal(sedan.serviceCategory, "sedan_comfort");

  const premium = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 4,
    luggageCount: 2,
    serviceCategory: "suv_premium",
    hasReturnTrip: false,
  }, rules);
  assert.equal(premium.outboundPriceEgp, 1200);
});

test("server rejects a customer-selected category that violates the approved capacity matrix", () => {
  assert.throws(() => calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 4,
    luggageCount: 4,
    serviceCategory: "suv_premium",
    hasReturnTrip: false,
  }), /فئة الخدمة لا تتوافق/);
});

test("server follows the same capacity matrix the booking form shows", () => {
  // Four passengers with four bags fit the published mini van combination
  // (up to four passengers and five bags), which is what the form offers.
  assert.equal(allocateServerVehicle(4, 4).effectiveCategory, "mini_van");
  assert.equal(allocateServerVehicle(3, 4, "mini_van").effectiveCategory, "mini_van");
  assert.equal(allocateServerVehicle(3, 4, "mini_van").selectedCategoryEligible, true);
  assert.equal(allocateServerVehicle(3, 4, "van").selectedCategoryEligible, true);
  assert.equal(allocateServerVehicle(2, 2, "van").selectedCategoryEligible, true);
  assert.equal(allocateServerVehicle(6, 1).effectiveCategory, "van");
});

test("server uses explicit direct route before a bidirectional reverse route", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "مطار برج العرب الدولي",
    dropoffLocation: "الإسكندرية",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, 850);
  assert.equal(result.matchedOutboundRuleId, "alex-borg-live");
});

test("server calculates both legs and never reports a partial total as a fixed total", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: true,
    returnPickupLocation: "مطار برج العرب الدولي",
    returnDropoffLocation: "الإسكندرية",
    returnUseDifferentCategory: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, 850);
  assert.equal(result.returnPriceEgp, 850);
  assert.equal(result.totalPriceEgp, 1700);
});

test("manual unverified address cannot inherit a customer-supplied city or a fixed fare", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "نادي سبورتنج - شارع بورسعيد",
    pickupCity: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, null);
  assert.equal(result.pricingType, "quote_required");
});

test("additional stops and unconfigured categories require an operator quote", () => {
  const stops = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    additionalStops: ["سموحة"],
    hasReturnTrip: false,
  }, rules);
  assert.equal(stops.outboundPriceEgp, null);
  assert.equal(stops.outboundQuoteReason, "additional_stops");

  const van = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 6,
    luggageCount: 4,
    serviceCategory: "van",
    hasReturnTrip: false,
  }, rules);
  assert.equal(van.outboundPriceEgp, null);
  assert.equal(van.outboundPricingType, "quote_required");
});

test("daily rental price is derived only from a recognized package identifier", () => {
  assert.equal(calculateServerDailyRentalPricing("daily-rental-8h").estimatedPrice, 2800);
  assert.equal(calculateServerDailyRentalPricing("daily-rental-12h").estimatedPrice, 3600);
  assert.throws(() => calculateServerDailyRentalPricing("daily-rental-unknown"));
});

test("Firestore REST documents decode into typed pricing-rule fields", () => {
  const result = decodeFirestoreDocument({
    fields: {
      origin: { stringValue: "الإسكندرية" },
      sedanPrice: { integerValue: "850" },
      isActive: { booleanValue: true },
      miniVanPrice: { nullValue: null },
    },
  });
  assert.deepEqual(result, {
    origin: "الإسكندرية",
    sedanPrice: 850,
    isActive: true,
    miniVanPrice: null,
  });
});

test("trusted reverse geocoder maps Alexandrian districts to the operational city", () => {
  for (const district of ["Shatby", "Bab Sharq", "Smouha", "Sporting", "Sidi Gaber", "الشاطبي", "باب شرق", "سموحة", "سبورتنج"]) {
    assert.equal(normalizeGeocodedCity({ country: "Egypt", city: district }), "الإسكندرية", district);
  }
  assert.equal(normalizeGeocodedCity({ country: "Egypt", city: "Bab Sharq", state: "Alexandria Governorate" }), "الإسكندرية");
});

test("trusted geocoder preserves Borg El Arab as an operationally distinct area", () => {
  assert.equal(normalizeGeocodedCity({ country: "Egypt", city: "New Borg El Arab" }), "برج العرب");
  assert.equal(normalizeGeocodedCity({ country: "Egypt", city: "برج العرب الجديدة" }), "برج العرب");
  assert.equal(normalizeGeocodedCity({ country: "United States", city: "Shatby", state: "Alexandria" }), "");
});

test("operational city plus canonical airport endpoint resolves the published Premium fare", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "الشاطبي — الإسكندرية",
    resolvedPickupCity: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffCity: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 4,
    serviceCategory: "suv_premium",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, 1200);
  assert.equal(result.totalPriceEgp, 1200);
  assert.equal(result.outboundPricingType, "fixed");
});


test("trusted booking location rejects Sporting coordinates that reverse-geocode outside Alexandria", async () => {
  const resolved = await resolveTrustedBookingLocation(
    "نادي سبورتنج — شارع بورسعيد",
    { latitude: 30.0, longitude: 31.2 },
    async () => ({
      ok: true,
      json: async () => ({
        features: [{ properties: { country: "Egypt", city: "Cairo", state: "Cairo Governorate" } }],
      }),
    }),
  );
  assert.equal(resolved.resolutionStatus, "label_coordinate_city_conflict");
  assert.equal(resolved.pricingEndpoint, "");
});

test("trusted booking location accepts Sporting coordinates that reverse-geocode to Alexandria", async () => {
  const resolved = await resolveTrustedBookingLocation(
    "نادي سبورتنج — شارع بورسعيد",
    { latitude: 31.215, longitude: 29.94 },
    async () => ({
      ok: true,
      json: async () => ({
        features: [{ properties: { country: "Egypt", city: "Sporting", state: "Alexandria Governorate" } }],
      }),
    }),
  );
  assert.equal(resolved.resolutionStatus, "verified_reverse_geocode");
  assert.equal(resolved.pricingEndpoint, "الإسكندرية");
});

test("canonical pricing endpoint is independent from the stored human city and address label", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "نادي سبورتنج — شارع بورسعيد — الإسكندرية",
    resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPriceEgp, 850);
  assert.equal(result.totalPriceEgp, 850);
  assert.equal(result.outboundPricingType, "fixed");
});

test("canonical endpoint fields are honored for return legs as well", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "عنوان تفصيلي غير قياسي",
    resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    hasReturnTrip: true,
    returnPickupLocation: "مطار برج العرب الدولي",
    resolvedReturnPickupEndpoint: "مطار برج العرب الدولي",
    returnDropoffLocation: "عنوان تفصيلي آخر",
    resolvedReturnDropoffEndpoint: "الإسكندرية",
  }, rules);
  assert.equal(result.outboundPriceEgp, 850);
  assert.equal(result.returnPriceEgp, 850);
  assert.equal(result.totalPriceEgp, 1700);
});


test("server authoritative mode never falls back to raw canonical text for a missing verified endpoint", () => {
  const result = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    resolvedPickupEndpoint: "",
    resolvedDropoffEndpoint: "",
  }, rules);
  assert.equal(result.outboundPriceEgp, null);
  assert.equal(result.totalPriceEgp, null);
  assert.equal(result.outboundQuoteReason, "missing_route");
  assert.equal(result.pricingType, "quote_required");
});

test("server authoritative mode uses only independently resolved endpoints on both trip legs", () => {
  const outboundOnly = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    resolvedPickupEndpoint: "الإسكندرية",
    resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    hasReturnTrip: true,
    returnPickupLocation: "مطار برج العرب الدولي",
    returnDropoffLocation: "الإسكندرية",
    resolvedReturnPickupEndpoint: "",
    resolvedReturnDropoffEndpoint: "",
  }, rules);
  assert.equal(outboundOnly.outboundPriceEgp, 850);
  assert.equal(outboundOnly.returnPriceEgp, null);
  assert.equal(outboundOnly.totalPriceEgp, null);
  assert.equal(outboundOnly.returnPricingType, "quote_required");
});


test("Borg El Arab city is not normalized as Borg El Arab International Airport", () => {
  assert.equal(normalizeServerLocation("برج العرب"), "برج العرب");
  assert.notEqual(normalizeServerLocation("برج العرب"), "borg-el-arab-airport");
  assert.equal(normalizeServerLocation("مطار برج العرب"), "borg-el-arab-airport");
});


test("trusted airport resolver accepts HBE coordinates when reverse geocoder returns a nearby Egyptian locality", async () => {
  const resolved = await resolveTrustedBookingLocation(
    "مطار برج العرب الدولي",
    { latitude: 30.9179, longitude: 29.6962 },
    async () => ({
      ok: true,
      json: async () => ({
        features: [{ properties: { country: "Egypt", city: "Borg El Arab", state: "Alexandria Governorate" } }],
      }),
    }),
  );
  assert.equal(resolved.resolutionStatus, "verified_airport_coordinates");
  assert.equal(resolved.pricingEndpoint, "مطار برج العرب الدولي");

  const pricing = calculateServerTransferPricing({
    pickupLocation: "الهلال الأحمر المصري - فرع الإسكندرية - باكوس، شارع عبد الرحمن الرافعى",
    resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffEndpoint: resolved.pricingEndpoint,
    passengersCount: 1,
    luggageCount: 1,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    hasReturnTrip: false,
  }, rules);
  assert.equal(pricing.outboundPriceEgp, 850);
  assert.equal(pricing.totalPriceEgp, 850);
  assert.equal(pricing.requiresPriceReview, false);
});

test("airport coordinate fallback refuses points outside the configured airport radius", async () => {
  const resolved = await resolveTrustedBookingLocation(
    "مطار برج العرب الدولي",
    { latitude: 30.95, longitude: 29.8 },
    async () => ({
      ok: true,
      json: async () => ({
        features: [{ properties: { country: "Egypt", city: "Borg El Arab", state: "Alexandria Governorate" } }],
      }),
    }),
  );
  assert.equal(resolved.resolutionStatus, "airport_identity_not_verified");
  assert.equal(resolved.pricingEndpoint, "");
});


test("official airport fare remains available when Firestore contains only partial custom route rules", () => {
  const partialRules = [{
    id: "custom-route-only", origin: "الإسكندرية", destination: "الساحل الشمالي",
    sedanPrice: 2400, isActive: true, bidirectional: true,
  }];
  const result = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية", resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي", resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 1, luggageCount: 1, serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true, hasReturnTrip: false,
  }, partialRules);
  assert.equal(result.outboundPriceEgp, 850);
  assert.equal(result.totalPriceEgp, 850);
  assert.equal(result.requiresPriceReview, false);
});

test("explicitly configured inactive route suppresses its built-in fallback", () => {
  const inactiveOverride = [{
    id: "disabled-alex-borg", origin: "الإسكندرية", destination: "مطار برج العرب الدولي",
    sedanPrice: 850, isActive: false, bidirectional: true,
  }];
  const result = calculateServerTransferPricing({
    pickupLocation: "الإسكندرية", resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي", resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 1, luggageCount: 1, serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true, hasReturnTrip: false,
  }, inactiveOverride);
  assert.equal(result.outboundPriceEgp, null);
  assert.equal(result.outboundQuoteReason, "unlisted_route");
});


test("partial Firestore official route retains published Premium fare when only Sedan is configured", () => {
  const partialOfficialRule = [{
    id: "alex-borg-partial-live",
    origin: "الإسكندرية",
    destination: "مطار برج العرب الدولي",
    sedanPrice: 900,
    isActive: true,
    bidirectional: true,
  }];
  const result = calculateServerTransferPricing({
    pickupLocation: "نادي سبورتنج - الإسكندرية",
    resolvedPickupEndpoint: "الإسكندرية",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 3,
    luggageCount: 4,
    serviceCategory: "suv_premium",
    requireResolvedEndpoints: true,
    hasReturnTrip: false,
  }, partialOfficialRule);
  assert.equal(result.outboundPriceEgp, 1200);
  assert.equal(result.totalPriceEgp, 1200);
  assert.equal(result.outboundPricingType, "fixed");
  assert.equal(result.requiresPriceReview, false);
  assert.equal(result.matchedOutboundRuleId, "alex-borg-partial-live");
});

test("the server prices the town of Borg El Arab as an unlisted route, not the airport", () => {
  const townPickup = calculateServerTransferPricing({
    pickupLocation: "برج العرب",
    resolvedPickupEndpoint: "برج العرب",
    dropoffLocation: "مطار برج العرب الدولي",
    resolvedDropoffEndpoint: "مطار برج العرب الدولي",
    passengersCount: 1,
    luggageCount: 0,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    hasReturnTrip: false,
  }, rules);
  assert.equal(townPickup.outboundPriceEgp, null);
  assert.equal(townPickup.outboundPricingType, "quote_required");
  assert.equal(townPickup.outboundQuoteReason, "unlisted_route");

  const airportPickup = calculateServerTransferPricing({
    pickupLocation: "مطار برج العرب الدولي",
    resolvedPickupEndpoint: "مطار برج العرب الدولي",
    dropoffLocation: "الإسكندرية",
    resolvedDropoffEndpoint: "الإسكندرية",
    passengersCount: 1,
    luggageCount: 0,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    hasReturnTrip: false,
  }, rules);
  assert.equal(airportPickup.outboundPriceEgp, 850);
  assert.equal(airportPickup.outboundPricingType, "fixed");
});

test("a town pickup to Cairo airport is an unlisted route, not an airport transfer", () => {
  assert.equal(normalizeServerLocation("برج العرب"), "برج العرب");
  const result = calculateServerTransferPricing({
    pickupLocation: "برج العرب",
    resolvedPickupEndpoint: "برج العرب",
    dropoffLocation: "مطار القاهرة الدولي",
    resolvedDropoffEndpoint: "مطار القاهرة الدولي",
    passengersCount: 1,
    luggageCount: 0,
    serviceCategory: "sedan_comfort",
    requireResolvedEndpoints: true,
    hasReturnTrip: false,
  }, rules);
  assert.equal(result.outboundPricingType, "quote_required");
  assert.equal(result.outboundQuoteReason, "unlisted_route");
});
