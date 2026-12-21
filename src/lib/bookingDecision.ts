import type { PricingRule, ServiceCategoryKey } from '../types';
import type { CapacityEvaluationResult, TripQuoteResult } from './bookingEngine';
import { resolvePricingEndpointFromLabels } from '../../shared/pricing-locations.js';
import {
  calculateTripQuote,
  evaluateVehicleCapacity,
  hasAdditionalJourneyStops,
} from './bookingEngine';

/**
 * A price is either resolved from an explicit route rule, intentionally left for
 * an operator quote, invalid for the requested route, or not applicable.
 * A quote-required state must never be interpreted as a zero-fare booking.
 */
export type BookingPricingState = 'fixed' | 'quote_required' | 'invalid' | 'not_applicable';
export type BookingPricingSource = 'provided_rules' | 'approved_code_fallback' | null;

export interface BookingLegInput {
  origin: string;
  destination: string;
  passengersCount: number;
  luggageCount: number;
  preferredCategory?: ServiceCategoryKey | null;
  pricingRules: PricingRule[];
  additionalStops?: string[];
  pricingEnabled?: boolean;
}

export interface BookingLegDecision {
  capacity: CapacityEvaluationResult;
  quote: TripQuoteResult | null;
  pricingState: BookingPricingState;
  priceEgp: number | null;
  pricingSource: BookingPricingSource;
  requiresPriceReview: boolean;
  requiresVehicleReview: boolean;
}


/** Canonicalize selected place labels to geocoder-confirmed cities for route tariffs. */
export function resolveBookingPricingLocations(data: {
  pickupLocation: string;
  dropoffLocation: string;
  pickupCity?: string;
  dropoffCity?: string;
  returnPickupLocation: string;
  returnDropoffLocation: string;
  returnPickupCity?: string;
  returnDropoffCity?: string;
}) {
  // The endpoint a leg prices against comes from the same shared resolver the
  // booking worker uses, so a leg the customer sees priced is the leg that gets
  // recorded with that price. An unresolved leg returns '' and is quoted.
  const resolve = (label: string, city?: string) =>
    resolvePricingEndpointFromLabels({ label, city: city || '' }).endpoint;
  return {
    outboundOrigin: resolve(data.pickupLocation, data.pickupCity),
    outboundDestination: resolve(data.dropoffLocation, data.dropoffCity),
    returnOrigin: resolve(data.returnPickupLocation, data.returnPickupCity),
    returnDestination: resolve(data.returnDropoffLocation, data.returnDropoffCity),
  };
}

/**
 * Resolve one leg through the same capacity and pricing authority.
 * This function is deliberately pure: callers supply the current rule set,
 * and no Firestore/UI state is read here. 'provided_rules' does not assert that
 * the caller's snapshot is fresh; freshness is owned by the catalog layer.
 */
export function evaluateBookingLeg(input: BookingLegInput): BookingLegDecision {
  const capacity = evaluateVehicleCapacity({
    passengersCount: input.passengersCount,
    luggageCount: input.luggageCount,
    preferredCategory: input.preferredCategory,
  });

  if (input.pricingEnabled === false) {
    return {
      capacity,
      quote: null,
      pricingState: 'not_applicable',
      priceEgp: null,
      pricingSource: null,
      requiresPriceReview: false,
      requiresVehicleReview: capacity.requiresAdminVehicleReview,
    };
  }

  const quote = calculateTripQuote({
    origin: input.origin,
    destination: input.destination,
    passengersCount: input.passengersCount,
    luggageCount: input.luggageCount,
    serviceCategory: capacity.effectiveCategory,
    pricingRules: input.pricingRules,
  });

  const hasAdditionalStops = hasAdditionalJourneyStops(input.additionalStops);
  const priceEgp =
    !hasAdditionalStops &&
    quote.valid &&
    !quote.requiresCustomQuote &&
    quote.fixedPrice !== null
      ? quote.fixedPrice
      : null;

  // Attribute a fare to caller-provided rules only when the exact rule that
  // produced the quote is present in the supplied snapshot. Unrelated route
  // rules must not make an approved fallback fare look catalog-derived.
  const matchedProvidedRule = quote.matchedRuleId
    ? input.pricingRules.some((rule) => rule.id === quote.matchedRuleId)
    : false;

  // An address nothing has confirmed needs a quote; it is not an invalid route.
  // calculateTripQuote marks it valid:false with requiresCustomQuote, and the
  // form must show «السعر بعد المراجعة» rather than an error.
  const pricingState: BookingPricingState = priceEgp !== null
    ? 'fixed'
    : quote.valid || quote.requiresCustomQuote
      ? 'quote_required'
      : 'invalid';

  const pricingSource: BookingPricingSource = priceEgp === null
    ? null
    : matchedProvidedRule
      ? 'provided_rules'
      : 'approved_code_fallback';

  return {
    capacity,
    quote,
    pricingState,
    priceEgp,
    pricingSource,
    requiresPriceReview: pricingState !== 'fixed',
    requiresVehicleReview: capacity.requiresAdminVehicleReview,
  };
}


export interface BookingTripDecisionInput {
  outbound: BookingLegInput;
  returning: BookingLegInput;
  hasReturnTrip: boolean;
  returnCategoryFollowsOutbound?: boolean;
}

export interface BookingTripDecision {
  outbound: BookingLegDecision;
  returning: BookingLegDecision;
  totalPriceEgp: number | null;
  requiresPriceReview: boolean;
  requiresVehicleReview: boolean;
}

/**
 * Resolve both legs through the same decision path and calculate a total only
 * when every requested leg has a fixed price. A one-way trip retains a return
 * capacity projection but marks return pricing as not applicable.
 */
export function evaluateBookingTrip(input: BookingTripDecisionInput): BookingTripDecision {
  const outbound = evaluateBookingLeg(input.outbound);
  const returning = evaluateBookingLeg({
    ...input.returning,
    preferredCategory: input.returnCategoryFollowsOutbound
      ? outbound.capacity.effectiveCategory
      : input.returning.preferredCategory,
    pricingEnabled: input.hasReturnTrip,
  });

  const totalPriceEgp =
    outbound.priceEgp !== null && (!input.hasReturnTrip || returning.priceEgp !== null)
      ? outbound.priceEgp + (input.hasReturnTrip && returning.priceEgp !== null ? returning.priceEgp : 0)
      : null;

  return {
    outbound,
    returning,
    totalPriceEgp,
    requiresPriceReview:
      outbound.requiresPriceReview ||
      (input.hasReturnTrip && returning.requiresPriceReview),
    requiresVehicleReview:
      outbound.requiresVehicleReview ||
      (input.hasReturnTrip && returning.requiresVehicleReview),
  };
}
