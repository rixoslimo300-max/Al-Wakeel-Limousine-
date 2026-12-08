import type { PricingRule, ServiceCategoryKey } from '../types';
import {
  CapacityEvaluationResult,
  TripQuoteResult,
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

  const hasStructuredProvidedRules = input.pricingRules.some(
    (rule) => Boolean(rule.origin?.trim() && rule.destination?.trim())
  );

  const pricingState: BookingPricingState = priceEgp !== null
    ? 'fixed'
    : quote.valid
      ? 'quote_required'
      : 'invalid';

  const pricingSource: BookingPricingSource = priceEgp === null
    ? null
    : hasStructuredProvidedRules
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
