import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_SERVICE_SLUGS, SERVICE_SEO_CATALOG } from '../src/data/seoCatalog.ts';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs.ts';
import { SERVICE_CATEGORY_REGISTRY } from '../src/data/serviceCategoryRegistry.ts';
import { SERVICE_CATEGORIES_CONTENT } from '../src/data/serviceCategoriesContent.ts';
import { SERVICE_CATEGORY_STATIC_COPY } from '../src/data/serviceCategoryStaticCopy.ts';
import { allocateVehicleForTrip } from '../src/lib/bookingEngine.ts';

const categorySource = readFileSync(new URL('../src/data/serviceCategoriesContent.ts', import.meta.url), 'utf8');
const viteSource = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');

test('every service category has one authoritative identity and editorial record', () => {
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORY_REGISTRY).sort());
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORY_STATIC_COPY).sort());
  for (const slug of ALL_SERVICE_SLUGS) {
    const identity = SERVICE_CATEGORY_REGISTRY[slug];
    const seo = SERVICE_SEO_CATALOG[slug];
    assert.equal(seo.key, identity.key, `${slug}: SEO category key comes from the identity registry`);
    assert.equal(seo.nameAr, identity.titleAr, `${slug}: Arabic name comes from the identity registry`);
    assert.equal(seo.nameEn, identity.titleEn, `${slug}: English name comes from the identity registry`);
    assert.equal(seo.path, `/services/${slug}`, `${slug}: canonical path`);
    assert.ok(SERVICE_CATEGORY_STATIC_COPY[slug].length >= 4, `${slug}: substantive prerender copy`);
    assert.ok(SERVICE_CATEGORY_STATIC_COPY[slug].every((paragraph) => paragraph.trim().length >= 80), `${slug}: no empty or thin prerender paragraph`);
    assert.ok(SERVICE_FAQ_ITEMS[slug]?.length > 0, `${slug}: canonical FAQ catalog exists`);
    assert.ok(categorySource.includes(`staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['${slug}']`), `${slug}: visible category record references canonical editorial copy`);
    assert.ok(categorySource.includes(`geoFaqItems: SERVICE_FAQ_ITEMS['${slug}']`), `${slug}: visible category record references canonical FAQ copy`);
  }
  assert.ok(viteSource.includes('const paragraphs = SERVICE_CATEGORY_STATIC_COPY[slug]'), 'prerender uses the same editorial copy source');
});

test('SEO metadata catalog contains metadata, not a second editorial or FAQ copy source', () => {
  for (const entry of Object.values(SERVICE_SEO_CATALOG)) {
    assert.equal('staticContent' in entry, false);
  }
});


test('published Premium capacity wording matches zero-to-maximum luggage eligibility', () => {
  const fourPassengersNoBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 0 });
  const fourPassengersThreeBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 3 });
  const fourPassengersFourBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 4 });
  const fivePassengersNoBags = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 0 });
  const fivePassengersTwoBags = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 2 });

  assert.ok(fourPassengersNoBags.allowedCategories.includes('suv_premium'));
  assert.ok(fourPassengersThreeBags.allowedCategories.includes('suv_premium'));
  assert.ok(!fourPassengersFourBags.allowedCategories.includes('suv_premium'));
  assert.ok(fivePassengersNoBags.allowedCategories.includes('suv_premium'));
  assert.ok(fivePassengersNoBags.allowedCategories.includes('mini_van_premium'));
  assert.ok(!fivePassengersTwoBags.allowedCategories.includes('suv_premium'));
  assert.ok(!fivePassengersTwoBags.allowedCategories.includes('mini_van_premium'));

  assert.ok(categorySource.includes("{ passengersAr: '4 ركاب', luggageAr: 'حتى 3 حقائب' }"));
  assert.ok(categorySource.includes("{ passengersAr: '5 ركاب', luggageAr: 'حتى حقيبة واحدة' }"));
  assert.ok(categorySource.includes('4 ركاب مع حتى 3 حقائب'));
  assert.ok(categorySource.includes('5 ركاب مع حتى حقيبة واحدة'));
  assert.ok(!categorySource.includes("luggageAr: '1–3 حقائب'"));
  assert.ok(SERVICE_CATEGORY_STATIC_COPY.premium.some((paragraph) => paragraph.includes('حتى 3 ركاب مع حتى 4 حقائب')));
  assert.ok(SERVICE_CATEGORY_STATIC_COPY.premium.some((paragraph) => paragraph.includes('4 ركاب مع حتى 3 حقائب')));
  assert.ok(SERVICE_CATEGORY_STATIC_COPY['mini-van-premium'].some((paragraph) => paragraph.includes('خمسة ركاب مع حتى حقيبة واحدة')));

});

function parsePassengerRange(value: string): { min: number; max: number } {
  const range = value.match(/(\\d+)\\s*[–-]\\s*(\\d+)/);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const upTo = value.match(/(\\d+)\\s+ركاب\\s+أو\\s+أقل/);
  if (upTo) return { min: 1, max: Number(upTo[1]) };
  const exact = value.match(/(\\d+)\\s+ركاب/);
  if (exact) return { min: Number(exact[1]), max: Number(exact[1]) };
  throw new Error(`Unsupported passenger capacity label: ${value}`);
}

function parseLuggageMaximum(value: string): number {
  const numeric = value.match(/حتى\\s*(\\d+)\\s*حقائب?/);
  if (numeric) return Number(numeric[1]);
  if (/حتى\\s*حقيبة\\s*واحدة/.test(value)) return 1;
  throw new Error(`Unsupported luggage capacity label: ${value}`);
}

function visibleCapacityAllows(
  slug: keyof typeof SERVICE_CATEGORIES_CONTENT,
  passengers: number,
  bags: number,
): boolean {
  const display = SERVICE_CATEGORIES_CONTENT[slug].capacityDisplayAr;
  if (display.kind === 'single') {
    const match = display.lineAr.match(/حتى\\s*(\\d+)\\s*ركاب\\s*و\\s*(\\d+)\\s*حقائب/);
    assert.ok(match, `${slug}: single capacity label is machine-readable`);
    return passengers <= Number(match[1]) && bags <= Number(match[2]);
  }
  return display.rows.some((row) => {
    const range = parsePassengerRange(row.passengersAr);
    return passengers >= range.min && passengers <= range.max &&
      bags <= parseLuggageMaximum(row.luggageAr);
  });
}

test('every published category capacity matches the booking engine for all 1–10 passenger and 0–10 bag combinations', () => {
  for (const slug of ALL_SERVICE_SLUGS) {
    const categoryKey = SERVICE_CATEGORY_REGISTRY[slug].key;
    for (let passengers = 1; passengers <= 10; passengers += 1) {
      for (let bags = 0; bags <= 10; bags += 1) {
        const engineAllows = allocateVehicleForTrip({
          passengersCount: passengers,
          luggageCount: bags,
        }).allowedCategories.includes(categoryKey);
        const pageAllows = visibleCapacityAllows(slug, passengers, bags);
        assert.equal(
          pageAllows,
          engineAllows,
          `${slug}: visible capacity disagrees with booking engine for ${passengers} passengers and ${bags} bags`,
        );
      }
    }
  }
});
