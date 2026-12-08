import type { PricingRule } from '../types';

export type PricingAuthority = 'verifying' | 'server' | 'fallback';

/**
 * Customer-facing prices must come from a server-confirmed snapshot.
 * LocalStorage and Firestore's IndexedDB cache remain useful for continuity,
 * but cannot establish that an operator-edited fare is current.
 * The approved in-code catalog remains the compatibility fallback; no
 * arbitrary cache-age threshold is introduced.
 */
export function resolveCustomerPricingRules(
  authority: PricingAuthority,
  configuredRules: PricingRule[],
  fallbackRules: PricingRule[],
): PricingRule[] {
  return authority === 'server' && configuredRules.length > 0
    ? configuredRules
    : fallbackRules;
}

export function getPricingAuthorityMessage(authority: PricingAuthority): string | null {
  if (authority === 'server') return null;
  if (authority === 'verifying') {
    return 'جارٍ التحقق من أحدث أسعار التشغيل؛ المعروض مؤقتًا هو التسعيرة الأساسية المعتمدة.';
  }
  return 'تعذر التحقق من أحدث أسعار التشغيل؛ المعروض هو التسعيرة الأساسية المعتمدة، والسعر النهائي يخضع للمراجعة عند الحاجة.';
}
