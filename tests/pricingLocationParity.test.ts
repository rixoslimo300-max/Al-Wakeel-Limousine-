import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBookingTrip, resolveBookingPricingLocations } from '../src/lib/bookingDecision.ts';
import { OFFICIAL_ROUTE_PRICING } from '../src/lib/bookingEngine.ts';
import { calculateServerTransferPricing } from '../workers/booking-reminders/booking-pricing.js';
import { resolveTrustedBookingLocation } from '../workers/booking-reminders/worker.js';
import { resolvePricingEndpointFromLabels } from '../shared/pricing-locations.js';

/**
 * The customer's quote and the price recorded with the booking come from the
 * same resolution. This is the regression test for the case that shipped once:
 * a form that showed 850 EGP and a server that recorded «عرض سعر» because the
 * leg carried no coordinates.
 */

const LEGS = [
  { label: 'الإسكندرية', city: 'الإسكندرية', endpoint: 'الإسكندرية' },
  { label: 'شارع ١٠، سموحة', city: 'الإسكندرية', endpoint: 'الإسكندرية' },
  { label: 'سموحة', city: 'الإسكندرية', endpoint: 'الإسكندرية' },
  { label: 'مطار برج العرب الدولي', city: 'برج العرب', endpoint: 'مطار برج العرب الدولي' },
  { label: 'مطار برج العرب (مطار الإسكندرية الدولي)', city: 'برج العرب', endpoint: 'مطار برج العرب الدولي' },
  { label: 'مطار القاهرة الدولي', city: 'القاهرة', endpoint: 'مطار القاهرة الدولي' },
  { label: 'الحي العاشر', city: '', endpoint: '' },
  { label: 'برج العرب', city: 'برج العرب', endpoint: '' },
];

for (const leg of LEGS) {
  test(`both sides resolve «${leg.label}» to the same endpoint`, async () => {
    assert.equal(resolvePricingEndpointFromLabels({ label: leg.label, city: leg.city }).endpoint, leg.endpoint);
    const client = resolveBookingPricingLocations({
      pickupLocation: leg.label,
      dropoffLocation: 'مطار برج العرب الدولي',
      pickupCity: leg.city,
      returnPickupLocation: '',
      returnDropoffLocation: '',
    });
    assert.equal(client.outboundOrigin, leg.endpoint);
    const server = await resolveTrustedBookingLocation(leg.label, undefined, leg.city);
    assert.equal(server.pricingEndpoint, leg.endpoint);
  });
}

function clientTotal(origin: string, destination: string, city: string) {
  const locations = resolveBookingPricingLocations({
    pickupLocation: origin,
    dropoffLocation: destination,
    pickupCity: city,
    dropoffCity: 'برج العرب',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  });
  const trip = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: locations.outboundOrigin,
      destination: locations.outboundDestination,
      passengersCount: 2,
      luggageCount: 2,
      preferredCategory: 'sedan_comfort',
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
    returning: {
      origin: '',
      destination: '',
      passengersCount: 2,
      luggageCount: 2,
      preferredCategory: null,
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
  });
  return trip.totalPriceEgp;
}

async function serverTotal(origin: string, destination: string, city: string) {
  const pickup = await resolveTrustedBookingLocation(origin, undefined, city);
  const dropoff = await resolveTrustedBookingLocation(destination, undefined, 'برج العرب');
  const pricing = calculateServerTransferPricing(
    {
      pickupLocation: origin,
      dropoffLocation: destination,
      resolvedPickupEndpoint: pickup.pricingEndpoint,
      resolvedDropoffEndpoint: dropoff.pricingEndpoint,
      requireResolvedEndpoints: true,
      passengersCount: 2,
      luggageCount: 2,
      serviceCategory: 'sedan_comfort',
      hasReturnTrip: false,
    },
    OFFICIAL_ROUTE_PRICING,
  );
  return pricing.totalPriceEgp;
}

test('a street address with a confirmed city is priced the same on both sides', async () => {
  const client = clientTotal('شارع ١٠، سموحة', 'مطار برج العرب الدولي', 'الإسكندرية');
  const server = await serverTotal('شارع ١٠، سموحة', 'مطار برج العرب الدولي', 'الإسكندرية');
  assert.equal(client, 850);
  assert.equal(server, 850);
});

test('an airport picked without coordinates is priced the same on both sides', async () => {
  const client = clientTotal('الإسكندرية', 'مطار برج العرب الدولي', 'الإسكندرية');
  const server = await serverTotal('الإسكندرية', 'مطار برج العرب الدولي', 'الإسكندرية');
  assert.equal(client, 850);
  assert.equal(server, 850);
});

test('the default route of the form opens on a price, not a quote', async () => {
  // The form opens on Alexandria -> Borg El Arab with one passenger and no
  // bags; that is a real, priced trip and must show its fare immediately.
  const locations = resolveBookingPricingLocations({
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'برج العرب',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  });
  const trip = evaluateBookingTrip({
    hasReturnTrip: false,
    returnCategoryFollowsOutbound: true,
    outbound: {
      origin: locations.outboundOrigin,
      destination: locations.outboundDestination,
      passengersCount: 1,
      luggageCount: 0,
      preferredCategory: null,
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
    returning: {
      origin: '',
      destination: '',
      passengersCount: 1,
      luggageCount: 0,
      preferredCategory: null,
      pricingRules: OFFICIAL_ROUTE_PRICING,
    },
  });
  assert.equal(trip.totalPriceEgp, 850);
  const pickup = await resolveTrustedBookingLocation('الإسكندرية', undefined, 'الإسكندرية');
  const dropoff = await resolveTrustedBookingLocation('مطار برج العرب الدولي', undefined, 'برج العرب');
  const server = calculateServerTransferPricing(
    {
      pickupLocation: 'الإسكندرية',
      dropoffLocation: 'مطار برج العرب الدولي',
      resolvedPickupEndpoint: pickup.pricingEndpoint,
      resolvedDropoffEndpoint: dropoff.pricingEndpoint,
      requireResolvedEndpoints: true,
      passengersCount: 1,
      luggageCount: 0,
      serviceCategory: 'sedan_comfort',
      hasReturnTrip: false,
    },
    OFFICIAL_ROUTE_PRICING,
  );
  assert.equal(server.totalPriceEgp, 850);
});

test('a leg nothing confirmed is quoted on both sides, never priced on one', async () => {
  const client = clientTotal('الحي العاشر', 'مطار برج العرب الدولي', '');
  const server = await serverTotal('الحي العاشر', 'مطار برج العرب الدولي', '');
  assert.equal(client, null);
  assert.equal(server, null);
});

test('the booking worker prices from the confirmed city the record carries', async () => {
  // The record the app sends carries pickupCity/dropoffCity; the worker passes
  // them into the resolver, so the city alone is enough to price the leg.
  const worker = await import('node:fs').then((fs) =>
    fs.readFileSync(new URL('../workers/booking-reminders/worker.js', import.meta.url), 'utf8'),
  );
  assert.match(worker, /resolveTrustedBookingLocation\(record\.pickupLocation, places\.pickup, record\.pickupCity \|\| ""\)/);
  assert.match(worker, /resolveTrustedBookingLocation\(record\.dropoffLocation, places\.dropoff, record\.dropoffCity \|\| ""\)/);
});
