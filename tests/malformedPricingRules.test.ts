import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findMalformedPricingRules } from '../src/lib/pricingRuleParser.ts';

const validDocument = {
  id: 'route-alex-borg',
  data: {
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    sedanPrice: 850,
    suvPrice: 1200,
    isActive: true,
  },
};

const missingDestination = {
  id: 'rule-2',
  data: { routeName: 'الإسكندرية - مطار القاهرة الدولي', baseRate: 3500, serviceId: 'cairo-airport' },
};

test('a complete pricing document is not reported as malformed', () => {
  assert.deepEqual(findMalformedPricingRules([validDocument]), []);
});

test('a document without endpoints is listed with the fields it is missing', () => {
  const [found] = findMalformedPricingRules([validDocument, missingDestination]);
  assert.equal(found.id, 'rule-2');
  assert.match(found.reason, /نقطة الانطلاق/);
  assert.match(found.reason, /الوجهة/);
});

test('the admin pricing tab lists malformed documents and deletes them through the same path', () => {
  const panel = readFileSync(join(process.cwd(), 'src/components/AdminDashboard.tsx'), 'utf8');
  assert.ok(panel.includes('findMalformedPricingRules(rawPricingDocuments)'));
  assert.ok(panel.includes('قواعد ناقصة البيانات'));
  assert.ok(panel.includes("batch.delete(doc(db, 'pricingRules', ruleId))"));
  assert.ok(panel.includes('malformedRules.length > 0'));
});
