import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_SERVICE_SLUGS, SERVICE_SEO_CATALOG } from '../src/data/seoCatalog.ts';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs.ts';
import { SERVICE_CATEGORY_REGISTRY } from '../src/data/serviceCategoryRegistry.ts';
import { SERVICE_CATEGORIES } from '../src/lib/bookingEngine.ts';
import type { ServiceCategorySlug } from '../src/data/serviceCategoryTypes.ts';
import { SERVICE_CATEGORY_EDITORIAL_METADATA, SERVICE_CATEGORY_STATIC_COPY } from '../src/data/serviceCategoryEditorial.ts';
import { allocateVehicleForTrip } from '../src/lib/bookingEngine.ts';

const categorySource = readFileSync(new URL('../src/data/serviceCategoriesContent.ts', import.meta.url), 'utf8');
const categoryContentSource = readFileSync(new URL('../src/data/serviceCategoriesContent.ts', import.meta.url), 'utf8');
const viteSource = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');

test('every service category has one authoritative identity and editorial record', () => {
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORY_REGISTRY).sort());
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORY_STATIC_COPY).sort());
  for (const slug of ALL_SERVICE_SLUGS) {
    const identity = SERVICE_CATEGORY_REGISTRY[slug];
    const seo = SERVICE_SEO_CATALOG[slug];
    const editorialMetadata = SERVICE_CATEGORY_EDITORIAL_METADATA[slug];
    assert.ok(editorialMetadata.seoTitle.trim().length >= 20, `${slug}: canonical SEO title exists`);
    assert.ok(editorialMetadata.metaDescription.trim().length >= 80, `${slug}: canonical meta description exists`);
    assert.ok(editorialMetadata.ogTitle.trim().length >= 20, `${slug}: canonical social title exists`);
    assert.ok(editorialMetadata.ogDescription.trim().length >= 80, `${slug}: canonical social description exists`);
    assert.ok(editorialMetadata.ogImagePath.startsWith('/og/'), `${slug}: canonical social image path exists`);
    assert.ok(editorialMetadata.ogImageAltAr.trim().length >= 20, `${slug}: canonical social image alt exists`);
    assert.equal(seo.seoTitle, editorialMetadata.seoTitle, `${slug}: SEO title is sourced from editorial metadata`);
    assert.equal(seo.metaDescription, editorialMetadata.metaDescription, `${slug}: meta description is sourced from editorial metadata`);
    assert.equal(seo.key, identity.key, `${slug}: SEO category key comes from the identity registry`);
    assert.equal(seo.nameAr, identity.titleAr, `${slug}: Arabic name comes from the identity registry`);
    assert.equal(seo.nameEn, identity.titleEn, `${slug}: English name comes from the identity registry`);
    assert.equal(seo.path, `/services/${slug}`, `${slug}: canonical path`);
    const bookingCategory = SERVICE_CATEGORIES[identity.key];
    assert.ok(bookingCategory, `${slug}: booking metadata uses the registered category key`);
    assert.equal(bookingCategory.titleAr, identity.titleAr, `${slug}: booking Arabic label matches the shared identity registry`);
    assert.equal(bookingCategory.titleEn, identity.titleEn, `${slug}: booking English label matches the shared identity registry`);
    assert.ok(categorySource.includes(`categoryKey: SERVICE_CATEGORY_REGISTRY['${slug}'].key`), `${slug}: visible content gets its category key from the identity registry`);
    assert.ok(categorySource.includes(`titleAr: SERVICE_CATEGORY_REGISTRY['${slug}'].titleAr`), `${slug}: visible Arabic title gets its value from the identity registry`);
    assert.ok(categorySource.includes(`titleEn: SERVICE_CATEGORY_REGISTRY['${slug}'].titleEn`), `${slug}: visible English title gets its value from the identity registry`);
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


test('booking category descriptions use the same zero-to-maximum capacity language as the allocation rules', () => {
  const expectedDescriptions: Record<ServiceCategorySlug, string> = {
    'sedan-comfort': 'حتى 3 ركاب و3 حقائب',
    premium: 'حتى 3 ركاب مع حتى 4 حقائب، أو 4 ركاب مع حتى 3 حقائب، أو 5 ركاب مع حتى حقيبة واحدة',
    'mini-van': 'حتى 4 ركاب و5 حقائب كحد أقصى',
    'mini-van-premium': 'حتى 3 ركاب مع حتى 5 حقائب أو 5 ركاب مع حتى حقيبة واحدة',
    van: '10 ركاب و10 حقائب',
  };
  for (const slug of ALL_SERVICE_SLUGS) {
    const expected = expectedDescriptions[slug];
    const identity = SERVICE_CATEGORY_REGISTRY[slug];
    assert.ok(
      SERVICE_CATEGORIES[identity.key].descriptionAr.includes(expected),
      `${slug}: booking description must describe the actual allowed maximum, including zero bags`,
    );
  }
});


test('homepage category comparison reuses each service page capacity record', () => {
  const comparisonSource = readFileSync(new URL('../src/components/ServiceCategoriesEditorial.tsx', import.meta.url), 'utf8');
  assert.ok(comparisonSource.includes('ORDERED_SERVICE_CATEGORY_SPECS.map((category) => ('));
  assert.ok(comparisonSource.includes('category.capacityDisplayAr'));
  assert.ok(comparisonSource.includes('category.comparisonUseAr'));
  assert.doesNotMatch(comparisonSource, /luggageAr:\s*['"]/);
  const categoryRecords = categoryContentSource.split('export const SERVICE_CATEGORIES_CONTENT:')[1]?.split('export const ORDERED_SERVICE_CATEGORY_SPECS')[0] || '';
  assert.equal((categoryRecords.match(/comparisonUseAr:/g) || []).length, ALL_SERVICE_SLUGS.length);
  assert.equal((categoryRecords.match(/capacityDisplayAr:/g) || []).length, ALL_SERVICE_SLUGS.length);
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
