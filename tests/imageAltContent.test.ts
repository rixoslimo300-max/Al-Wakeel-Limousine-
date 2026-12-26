import assert from 'node:assert/strict';
import test from 'node:test';
import { DESTINATION_PAGE_SLUGS, DESTINATION_PAGES } from '../src/data/destinationPages';
import { ORDERED_SERVICE_CATEGORY_SPECS } from '../src/data/serviceCategoriesContent';
import { describeVerifiedFleetImageAlt, VERIFIED_FLEET_MODELS } from '../src/data/verifiedFleet';

const genericAltPatterns = [
  /^صورة تمثيلية/i,
  /^الصورة التمثيلية/i,
  /^صورة السيارة$/i,
  /^صورة المركبة$/i,
];

test('every service category hero image has a specific Arabic description', () => {
  for (const spec of ORDERED_SERVICE_CATEGORY_SPECS) {
    assert.ok(spec.heroImageAltAr.trim().length >= 25, `${spec.slug} hero alt must describe its image`);
    assert.ok(spec.heroImageAltAr.length <= 180, `${spec.slug} hero alt must fit the media library limit`);
    assert.ok(!genericAltPatterns.some((pattern) => pattern.test(spec.heroImageAltAr)), `${spec.slug} hero alt must not be generic`);
  }
});

test('every service gallery image has a distinct, useful Arabic description', () => {
  const allAlts: string[] = [];
  for (const spec of ORDERED_SERVICE_CATEGORY_SPECS) {
    for (const shot of spec.galleryShots) {
      assert.ok(shot.altAr.trim().length >= 25, `${spec.slug}/${shot.id} alt must describe the visible image`);
      assert.ok(shot.altAr.length <= 180, `${spec.slug}/${shot.id} alt must fit the media library limit`);
      assert.ok(!genericAltPatterns.some((pattern) => pattern.test(shot.altAr)), `${spec.slug}/${shot.id} alt must not be generic`);
      allAlts.push(shot.altAr);
    }
  }
  assert.equal(new Set(allAlts).size, allAlts.length, 'gallery descriptions should not be duplicated');
});

test('every destination social image has a route-specific Arabic description', () => {
  for (const slug of DESTINATION_PAGE_SLUGS) {
    const page = DESTINATION_PAGES[slug];
    assert.ok(page.ogImageAltAr.trim().length >= 35, `${slug} social image alt must be descriptive`);
    assert.ok(page.ogImageAltAr.length <= 180, `${slug} social image alt must fit the media library limit`);
    assert.match(page.ogImageAltAr, /الإسكندرية/);
    assert.ok(!genericAltPatterns.some((pattern) => pattern.test(page.ogImageAltAr)), `${slug} social image alt must not be generic`);
  }
});

test('fleet image descriptions use the verified Arabic model and confirmed color', () => {
  for (const model of VERIFIED_FLEET_MODELS.filter((item) => item.imageUrl)) {
    const alt = describeVerifiedFleetImageAlt(model.id);
    assert.ok(alt.startsWith(model.nameAr), `${model.id} alt must use the verified Arabic model name`);
    assert.ok(alt.includes('ضمن أسطول الوكيل لخدمات الليموزين'), `${model.id} alt must identify the service context`);
    if (model.colorConfirmed) assert.ok(alt.includes(model.colorLabelAr), `${model.id} alt must use its confirmed color`);
    assert.ok(alt.length <= 180, `${model.id} alt must fit the media library limit`);
  }
});
