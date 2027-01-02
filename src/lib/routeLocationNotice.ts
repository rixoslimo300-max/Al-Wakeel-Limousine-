import { PRICING_PLACES, resolvePricingEndpointFromLabels } from '../../shared/pricing-locations.js';

/**
 * What the booking form tells a customer whose typed place is not one the
 * published fares know.
 *
 * The fare catalogue only prices places that resolve to a pricing endpoint
 * (see `shared/pricing-locations.js`). A free-text place that resolves to
 * nothing is quoted «بعد مراجعة التفاصيل» on both sides of the booking, which
 * is correct but reads like a fault when the customer meant an airport the
 * catalogue does know. So the form says why the number is missing, offers the
 * nearest listed place as a tap, and still lets the customer continue: a place
 * outside the directory is a quote, never a refusal.
 */
export interface RouteLocationNotice {
  /** One line, in the customer's language, naming their own words. */
  message: string;
  /** Listed places that look like what was typed, as exact labels to offer. */
  suggestions: string[];
}

/** Compare Arabic spellings without diacritics, hamza forms or a leading «ال». */
function normalize(value: string): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^ال/, '');
}

/**
 * The notice for one leg, or null when the leg resolves (or is too short to
 * judge yet: one or two letters is typing, not a place).
 */
export function routeLocationNotice(label: string, city = ''): RouteLocationNotice | null {
  const typed = String(label ?? '').trim();
  if (normalize(typed).length < 3) return null;

  const resolved = resolvePricingEndpointFromLabels({ label: typed, city });
  if (resolved.status !== 'unresolved') return null;

  const needle = normalize(typed);
  const suggestions = new Set<string>();
  for (const place of PRICING_PLACES) {
    const looksLikeIt = place.values.some((value) => {
      const candidate = normalize(value);
      return candidate.length >= 4 && (candidate.includes(needle) || needle.includes(candidate));
    });
    if (looksLikeIt) suggestions.add(place.endpoint);
    if (suggestions.size >= 2) break;
  }

  return {
    message:
      `«${typed}» ليس من الأماكن المعتمدة في قائمة الأسعار، لذا سيظهر السعر «بعد مراجعة التفاصيل». ` +
      'يمكنك المتابعة، وسيراجع فريق التشغيل المكان ويرسل لك عرض سعر.',
    suggestions: [...suggestions],
  };
}

/**
 * True when this leg names a place the published fares know, from what the
 * customer typed or picked. False means the fare cannot be shown yet.
 */
export function isPricedLocation(label: string, city = ''): boolean {
  return Boolean(resolvePricingEndpointFromLabels({ label: String(label ?? ''), city: city || '' }).endpoint);
}
