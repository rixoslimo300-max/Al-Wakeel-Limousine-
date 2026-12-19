import { calculateTripQuote } from './bookingEngine';
import type { PricingRule, ServiceCategoryKey } from '../types';

// Every surface that shows a route price (destination cards, the category page,
// the services section) asks this one function, so the three of them can never
// disagree about which category gets which passenger count.
const PASSENGERS_BY_CATEGORY: Record<string, number> = {
  van: 7,
  mini_van: 3,
  mini_van_premium: 3,
};

export function resolveRouteDisplayPrice(
  origin: string,
  destination: string,
  category: ServiceCategoryKey,
  pricingRules: PricingRule[],
): number | null {
  const quote = calculateTripQuote({
    origin,
    destination,
    passengersCount: PASSENGERS_BY_CATEGORY[category] ?? 2,
    luggageCount: 0,
    serviceCategory: category,
    pricingRules,
  });
  return quote.fixedPrice;
}
