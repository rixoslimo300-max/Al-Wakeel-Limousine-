import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_ROUTE_PRICING } from '../src/lib/bookingEngine.ts';
import { evaluateBookingTrip, resolveBookingPricingLocations } from '../src/lib/bookingDecision.ts';

/**
 * Price parity for the three-field address.
 *
 * The booking form composes one text from city, district and street. These
 * fixtures record what the pricing decision was before the fields changed, so
 * the same routes must resolve to the same endpoint pair, the same decision
 * (fixed or quote) and the same amount afterwards. The fares are the published
 * ones in OFFICIAL_ROUTE_PRICING, not invented values.
 */

interface RouteFixture {
  label: string;
  pickupLocation: string;
  dropoffLocation: string;
  pickupCity: string;
  dropoffCity: string;
  expectedOrigin: string;
  expectedDestination: string;
  expectedState: 'fixed' | 'quote_required';
  expectedPrice: number | null;
}

const FIXTURES: RouteFixture[] = [
  {
    label: 'city alone keeps the published Borg El Arab fare',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'برج العرب',
    expectedOrigin: 'الإسكندرية',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'fixed',
    expectedPrice: 850,
  },
  {
    label: 'a district inside the priced city keeps the same fare',
    pickupLocation: 'سموحة، الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'برج العرب',
    expectedOrigin: 'الإسكندرية',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'fixed',
    expectedPrice: 850,
  },
  {
    label: 'a street added to the district keeps the same fare',
    pickupLocation: 'شارع ١٠، سموحة، الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'برج العرب',
    expectedOrigin: 'الإسكندرية',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'fixed',
    expectedPrice: 850,
  },
  {
    label: 'an airport pickup is still its own priced endpoint',
    pickupLocation: 'مطار برج العرب الدولي',
    dropoffLocation: 'الإسكندرية',
    pickupCity: 'برج العرب',
    dropoffCity: 'الإسكندرية',
    expectedOrigin: 'مطار برج العرب الدولي',
    expectedDestination: 'الإسكندرية',
    expectedState: 'fixed',
    expectedPrice: 850,
  },
  {
    label: 'the Cairo airport route is unchanged',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار القاهرة الدولي',
    pickupCity: 'الإسكندرية',
    dropoffCity: 'القاهرة',
    expectedOrigin: 'الإسكندرية',
    expectedDestination: 'مطار القاهرة الدولي',
    expectedState: 'fixed',
    expectedPrice: 1850,
  },
  {
    // The three fields do not confirm a city for a district we do not list, so
    // this route stays a quote exactly as it did before the fields existed.
    label: 'a district that is not in the list stays a quote',
    pickupLocation: 'الحي العاشر، الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: '',
    dropoffCity: '',
    // Nothing confirmed this leg, so it resolves to no endpoint at all and is
    // quoted. It used to carry the raw text, which never matched a fare either.
    expectedOrigin: '',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'quote_required',
    expectedPrice: null,
  },
  {
    label: 'no confirmed city asks for a quote instead of guessing a fare',
    pickupLocation: 'الحي العاشر',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: '',
    dropoffCity: '',
    expectedOrigin: '',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'quote_required',
    expectedPrice: null,
  },
  {
    // A full city name typed in the field prices exactly as it did when it was
    // typed into the old address box: the engine matches the endpoint text
    // itself, with or without the city prop.
    label: 'a full city name typed by hand prices like the old address box did',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: '',
    dropoffCity: '',
    expectedOrigin: 'الإسكندرية',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'fixed',
    expectedPrice: 850,
  },
  {
    // The town of Borg El Arab is not the airport: the name alone used to
    // resolve to the airport endpoint and pay the airport fare.
    label: 'the town of Borg El Arab asks for a price review instead of the airport fare',
    pickupLocation: 'برج العرب',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: 'برج العرب',
    dropoffCity: 'برج العرب',
    expectedOrigin: '',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'quote_required',
    expectedPrice: null,
  },
  {
    label: 'the town of Borg El Arab is a quote in the return direction too',
    pickupLocation: 'مطار برج العرب الدولي',
    dropoffLocation: 'برج العرب',
    pickupCity: 'برج العرب',
    dropoffCity: 'برج العرب',
    expectedOrigin: 'مطار برج العرب الدولي',
    expectedDestination: '',
    expectedState: 'quote_required',
    expectedPrice: null,
  },
  {
    label: 'a partial city name never resolves to a priced endpoint',
    pickupLocation: 'الإسكندر',
    dropoffLocation: 'مطار برج العرب الدولي',
    pickupCity: '',
    dropoffCity: '',
    expectedOrigin: '',
    expectedDestination: 'مطار برج العرب الدولي',
    expectedState: 'quote_required',
    expectedPrice: null,
  },
];

for (const fixture of FIXTURES) {
  test(fixture.label, () => {
    const locations = resolveBookingPricingLocations({
      pickupLocation: fixture.pickupLocation,
      dropoffLocation: fixture.dropoffLocation,
      pickupCity: fixture.pickupCity,
      dropoffCity: fixture.dropoffCity,
      returnPickupLocation: '',
      returnDropoffLocation: '',
    });
    assert.equal(locations.outboundOrigin, fixture.expectedOrigin);
    assert.equal(locations.outboundDestination, fixture.expectedDestination);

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

    assert.equal(decision.outbound.pricingState, fixture.expectedState);
    assert.equal(decision.outbound.priceEgp, fixture.expectedPrice);
  });
}

test('the premium category on the same route keeps its published fare', () => {
  const locations = resolveBookingPricingLocations({
    pickupLocation: 'سموحة، الإسكندرية',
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
  assert.equal(decision.outbound.pricingState, 'fixed');
  assert.equal(decision.outbound.priceEgp, 1200);
});
