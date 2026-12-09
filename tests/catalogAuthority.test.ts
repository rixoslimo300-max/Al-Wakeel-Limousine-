import test from 'node:test';
import assert from 'node:assert/strict';
import { getPricingAuthorityMessage, resolveCustomerPricingRules } from '../src/lib/catalogAuthority.ts';
import type { PricingRule } from '../src/types.ts';

const approvedFallback = [{
  id: 'approved-route',
  serviceId: 'transfer',
  vehicleCategoryId: 'sedan',
  routeName: 'Alexandria to Borg El Arab',
  origin: 'الإسكندرية',
  destination: 'مطار برج العرب الدولي',
  baseRate: 850,
  notes: '',
  sedanPrice: 850,
  suvPrice: 1200,
  miniVanPrice: null,
  miniVanPremiumPrice: null,
  vanPrice: null,
  isActive: true,
  bidirectional: true,
}] as PricingRule[];

const cachedOldFare = [{
  ...approvedFallback[0],
  id: 'cached-old',
  sedanPrice: 1,
  suvPrice: 2,
}] as PricingRule[];

test('verifying authority never exposes persisted/cache fare as customer-confirmed pricing', () => {
  const resolved = resolveCustomerPricingRules('verifying', cachedOldFare, approvedFallback);
  assert.strictEqual(resolved, approvedFallback);
  assert.equal(resolved[0].sedanPrice, 850);
  assert.match(getPricingAuthorityMessage('verifying') ?? '', /التحقق/);
});

test('fallback authority rejects stale catalog values and uses approved fallback rules', () => {
  const resolved = resolveCustomerPricingRules('fallback', cachedOldFare, approvedFallback);
  assert.strictEqual(resolved, approvedFallback);
  assert.notEqual(resolved[0].sedanPrice, 1);
  assert.match(getPricingAuthorityMessage('fallback') ?? '', /تعذر التحقق/);
});

test('only a server-confirmed authority may expose the live catalog fares', () => {
  const liveRules = [{ ...approvedFallback[0], id: 'server-rule', sedanPrice: 975 }] as PricingRule[];
  const resolved = resolveCustomerPricingRules('server', liveRules, approvedFallback);
  assert.strictEqual(resolved, liveRules);
  assert.equal(resolved[0].sedanPrice, 975);
  assert.equal(getPricingAuthorityMessage('server'), null);
});

test('server authority with an empty rule set fails closed to approved fallback', () => {
  assert.strictEqual(resolveCustomerPricingRules('server', [], approvedFallback), approvedFallback);
});
