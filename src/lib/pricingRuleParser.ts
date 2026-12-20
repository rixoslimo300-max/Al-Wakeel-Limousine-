import type { PricingRule } from '../types';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function positivePrice(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : null;
}

function nonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

/**
 * Parse a Firestore/cache pricing document at the trust boundary.
 * Invalid or absent category fares become null (quote-required), never zero.
 * Documents without a stable ID and explicit route endpoints are ignored.
 */
export function parsePricingRule(
  value: unknown,
  documentId?: string
): PricingRule | null {
  if (!isRecord(value)) return null;

  const id = nonEmptyString(documentId) || nonEmptyString(value.id);
  const origin = nonEmptyString(value.origin);
  const destination = nonEmptyString(value.destination);
  if (!id || !origin || !destination) return null;

  const routeName = nonEmptyString(value.routeName) || `${origin} ↔ ${destination}`;
  const serviceId = nonEmptyString(value.serviceId) || 'custom-route';
  const vehicleCategoryId = nonEmptyString(value.vehicleCategoryId) || 'sedan-luxury';

  return {
    id,
    serviceId,
    vehicleCategoryId,
    routeName,
    origin,
    destination,
    baseRate: nonNegativeNumber(value.baseRate),
    notes: typeof value.notes === 'string' ? value.notes.trim() : '',
    sedanPrice: positivePrice(value.sedanPrice),
    suvPrice: positivePrice(value.suvPrice),
    miniVanPrice: positivePrice(value.miniVanPrice),
    miniVanPremiumPrice: positivePrice(value.miniVanPremiumPrice),
    vanPrice: positivePrice(value.vanPrice),
    isActive: value.isActive === undefined ? true : value.isActive === true,
    bidirectional: value.bidirectional === true,
  };
}

/** Parse a list defensively and retain only complete, route-addressable rules. */
export function parsePricingRules(values: unknown): PricingRule[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((value) => parsePricingRule(value))
    .filter((rule): rule is PricingRule => rule !== null);
}


export interface MalformedPricingRuleDocument {
  id: string;
  reason: string;
  raw: Record<string, unknown>;
}

/**
 * Pricing documents the app cannot use: no id, no origin, no destination or
 * no readable prices. They are the ones the catalogue quietly drops, so the
 * admin panel lists them by name and lets an admin remove them.
 */
export function findMalformedPricingRules(
  documents: Array<{ id: string; data: Record<string, unknown> }>
): MalformedPricingRuleDocument[] {
  const malformed: MalformedPricingRuleDocument[] = [];
  for (const document of documents) {
    const parsed = parsePricingRule(document.data, document.id);
    if (parsed) continue;
    const missing: string[] = [];
    if (!nonEmptyString(document.data.origin)) missing.push('نقطة الانطلاق');
    if (!nonEmptyString(document.data.destination)) missing.push('الوجهة');
    malformed.push({
      id: document.id,
      reason: missing.length ? `ناقص: ${missing.join(' و')}` : 'بيانات غير صالحة',
      raw: document.data,
    });
  }
  return malformed;
}
