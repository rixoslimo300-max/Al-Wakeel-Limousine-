import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildFleetImageAlt } from '../src/lib/imageAlt';

const serviceSource = readFileSync(new URL('../src/data/serviceCategoriesContent.ts', import.meta.url), 'utf8');
const destinationSource = readFileSync(new URL('../src/data/destinationPages.ts', import.meta.url), 'utf8');
const fleetSource = readFileSync(new URL('../src/data/verifiedFleet.ts', import.meta.url), 'utf8');
const bookingSource = readFileSync(new URL('../src/components/BookingModal.tsx', import.meta.url), 'utf8');

const genericAltPatterns = [
  /^صورة تمثيلية/i,
  /^الصورة التمثيلية/i,
  /^صورة السيارة$/i,
  /^صورة المركبة$/i,
];

const galleryAlts = [...serviceSource.matchAll(/altAr:\s*'([^']+)'/g)].map((match) => match[1]);
const heroAlts = [...serviceSource.matchAll(/heroImageAltAr:\s*'([^']+)'/g)].map((match) => match[1]);
const destinationAlts = [...destinationSource.matchAll(/ogImageAltAr:\s*"([^"]+)"/g)].map((match) => match[1]);

test('every service category hero image has a specific Arabic description', () => {
  assert.equal(heroAlts.length, 5, 'all five service categories must define a hero alt');
  for (const alt of heroAlts) {
    assert.ok(alt.trim().length >= 25, 'hero alt must describe its image');
    assert.ok(alt.length <= 180, 'hero alt must fit the media library limit');
    assert.ok(!genericAltPatterns.some((pattern) => pattern.test(alt)), 'hero alt must not be generic');
  }
});

test('every service gallery image has a distinct, useful Arabic description', () => {
  assert.equal(galleryAlts.length, 23, 'all service gallery images must define an alt');
  for (const alt of galleryAlts) {
    assert.ok(alt.trim().length >= 25, 'gallery alt must describe the visible image');
    assert.ok(alt.length <= 180, 'gallery alt must fit the media library limit');
    assert.ok(!genericAltPatterns.some((pattern) => pattern.test(alt)), 'gallery alt must not be generic');
  }
  assert.equal(new Set(galleryAlts).size, galleryAlts.length, 'gallery descriptions should not be duplicated');
});

test('every destination social image has a route-specific Arabic description', () => {
  assert.equal(destinationAlts.length, 6, 'all six destination pages must define a social image alt');
  for (const alt of destinationAlts) {
    assert.ok(alt.trim().length >= 35, 'destination image alt must be descriptive');
    assert.ok(alt.length <= 180, 'destination image alt must fit the media library limit');
    assert.match(alt, /الإسكندرية/);
    assert.ok(!genericAltPatterns.some((pattern) => pattern.test(alt)), 'destination image alt must not be generic');
  }
});

test('allocated fleet images use a canonical Arabic model-and-color description', () => {
  assert.equal(
    buildFleetImageAlt('سوايست S07 2027', true, 'أسود'),
    'سوايست S07 2027 باللون أسود ضمن أسطول الوكيل لخدمات الليموزين',
  );
  assert.equal(
    buildFleetImageAlt('جيتور X70', false, 'أسود'),
    'جيتور X70 ضمن أسطول الوكيل لخدمات الليموزين',
  );
  assert.match(fleetSource, /buildFleetImageAlt\(model\.nameAr, model\.colorConfirmed, model\.colorLabelAr\)/);
  assert.equal(
    (bookingSource.match(/describeVerifiedFleetImageAlt\(pricingSummary\.outboundAllocation\.representativeVehicleId\)/g) || []).length,
    2,
    'both allocated-vehicle images in booking must use the canonical alt helper',
  );
});
