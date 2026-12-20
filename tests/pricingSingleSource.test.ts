import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAILY_RENTAL_PACKAGES,
  MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES,
  MINIMUM_RETURN_DEPARTURE_GAP_MINUTES,
  MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES,
  OFFICIAL_ROUTE_PRICING,
} from '../src/lib/bookingEngine.ts';
import {
  OFFICIAL_ROUTE_PRICING as SERVER_ROUTE_PRICING,
  calculateServerDailyRentalPricing,
  calculateServerTransferPricing,
} from '../workers/booking-reminders/booking-pricing.js';
import {
  AIRPORT_ROUTE_FARES,
  BOOKING_TIMING_MINUTES,
  DAILY_RENTAL_FARES,
} from '../shared/pricing-fares.js';

/**
 * Every fare must exist in one place only: shared/pricing-fares.js.
 * These tests fail if the app and the worker stop agreeing, if a fare is
 * copied back into either side, or if the timing rules drift apart.
 */

const FARE_FIELDS = [
  'sedanPrice',
  'suvPrice',
  'miniVanPrice',
  'miniVanPremiumPrice',
  'vanPrice',
] as const;

const FARE_LITERALS = /\b(?:850|1200|1850|2200|2800|3600)\b/;

function readSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

test('the app builds its route table from the shared fares', () => {
  assert.equal(OFFICIAL_ROUTE_PRICING.length, AIRPORT_ROUTE_FARES.length);
  for (const fare of AIRPORT_ROUTE_FARES) {
    const rule = OFFICIAL_ROUTE_PRICING.find((candidate) => candidate.id === fare.id);
    assert.ok(rule, `the app is missing route ${fare.id}`);
    assert.equal(rule.origin, fare.origin);
    assert.equal(rule.destination, fare.destination);
    assert.equal(rule.isActive, fare.isActive);
    assert.equal(rule.bidirectional, fare.bidirectional);
    for (const field of FARE_FIELDS) {
      assert.equal(rule[field] ?? null, fare[field] ?? null, `${fare.id} ${field} drifted`);
    }
  }
});

test('the worker prices exactly the fares the app shows', () => {
  assert.deepEqual(SERVER_ROUTE_PRICING, AIRPORT_ROUTE_FARES.map((fare) => ({ ...fare })));
});

test('no fare is copied back into the app or the worker', () => {
  for (const path of ['../src/lib/bookingEngine.ts', '../src/data/mockData.ts', '../workers/booking-reminders/booking-pricing.js']) {
    const source = readSource(path);
    const match = source.match(FARE_LITERALS);
    assert.equal(match, null, `${path} hardcodes the fare ${match?.[0]}; read it from shared/pricing-fares.js`);
  }
});

test('daily rental packages read the shared fares and limits', () => {
  for (const pkg of DAILY_RENTAL_PACKAGES) {
    const shared = DAILY_RENTAL_FARES[pkg.id];
    assert.ok(shared, `the shared fares are missing ${pkg.id}`);
    assert.equal(pkg.priceEgp, shared.price);
    assert.equal(pkg.maxHours, shared.maxHours);
    assert.equal(pkg.maxKm, shared.maxKm);
    assert.equal(pkg.titleAr, shared.titleAr);
    assert.deepEqual(calculateServerDailyRentalPricing(pkg.id), {
      estimatedPrice: shared.price,
      packageId: pkg.id,
      maxHours: shared.maxHours,
      maxKm: shared.maxKm,
    });
  }
  assert.throws(() => calculateServerDailyRentalPricing('daily-rental-24h'));
});

test('the notice and return-gap rules come from the shared timing figures', () => {
  assert.equal(MINIMUM_STANDARD_BOOKING_NOTICE_MINUTES, BOOKING_TIMING_MINUTES.standardNotice);
  assert.equal(MINIMUM_AIRPORT_BOOKING_NOTICE_MINUTES, BOOKING_TIMING_MINUTES.airportNotice);
  assert.equal(MINIMUM_RETURN_DEPARTURE_GAP_MINUTES, BOOKING_TIMING_MINUTES.returnGap);
});

test('the worker still prices the published routes with no operator overrides', () => {
  const borgSedan = calculateServerTransferPricing({
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 2,
    serviceCategory: 'sedan_comfort',
  }, []);
  assert.equal(borgSedan.outboundPriceEgp, AIRPORT_ROUTE_FARES[0].sedanPrice);
  assert.equal(borgSedan.pricingType, 'fixed');

  const cairoSuv = calculateServerTransferPricing({
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار القاهرة الدولي',
    passengersCount: 2,
    luggageCount: 4,
    serviceCategory: 'suv_premium',
  }, []);
  assert.equal(cairoSuv.outboundPriceEgp, AIRPORT_ROUTE_FARES[1].suvPrice);
});

test('operator overrides in Firestore still win over the shared fallback, per category', () => {
  const override = [{
    id: 'route-alex-borg-live',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    suvPrice: 1500,
    isActive: true,
    bidirectional: true,
  }];
  const suv = calculateServerTransferPricing({
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 4,
    serviceCategory: 'suv_premium',
  }, override);
  assert.equal(suv.outboundPriceEgp, 1500, 'the configured premium fare must be used');

  const sedan = calculateServerTransferPricing({
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    passengersCount: 2,
    luggageCount: 2,
    serviceCategory: 'sedan_comfort',
  }, override);
  assert.equal(
    sedan.outboundPriceEgp,
    AIRPORT_ROUTE_FARES[0].sedanPrice,
    'a partial override must not drop the published sedan fare',
  );
});
