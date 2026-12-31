import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_SERVICE_SLUGS, SERVICE_SEO_CATALOG } from '../src/data/seoCatalog.ts';
import { SERVICE_CATEGORIES_CONTENT } from '../src/data/serviceCategoriesContent.ts';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs.ts';
import { SERVICE_CATEGORY_REGISTRY } from '../src/data/serviceCategoryRegistry.ts';
import { SERVICE_CATEGORY_STATIC_COPY } from '../src/data/serviceCategoryStaticCopy.ts';

test('every service category has one authoritative content record shared by the app and prerender', () => {
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORIES_CONTENT).sort());
  assert.deepEqual([...ALL_SERVICE_SLUGS].sort(), Object.keys(SERVICE_CATEGORY_STATIC_COPY).sort());
  for (const slug of ALL_SERVICE_SLUGS) {
    const content = SERVICE_CATEGORIES_CONTENT[slug];
    const seo = SERVICE_SEO_CATALOG[slug];
    assert.equal(content.slug, slug, `${slug}: content slug`);
    assert.equal(content.categoryKey, SERVICE_CATEGORY_REGISTRY[slug].key, `${slug}: registry category key parity`);
    assert.equal(content.categoryKey, seo.key, `${slug}: SEO category key parity`);
    assert.equal(content.titleAr, SERVICE_CATEGORY_REGISTRY[slug].titleAr, `${slug}: registry Arabic category name parity`);
    assert.equal(content.titleAr, seo.nameAr, `${slug}: SEO Arabic category name parity`);
    assert.equal(content.titleEn, SERVICE_CATEGORY_REGISTRY[slug].titleEn, `${slug}: registry English category name parity`);
    assert.equal(content.titleEn, seo.nameEn, `${slug}: SEO English category name parity`);
    assert.equal(seo.path, `/services/${slug}`, `${slug}: canonical path`);
    assert.deepEqual(content.staticSeoParagraphsAr, SERVICE_CATEGORY_STATIC_COPY[slug], `${slug}: static prerender uses the canonical editorial copy`);
    assert.ok(content.staticSeoParagraphsAr.length >= 4, `${slug}: substantive prerender copy`);
    assert.ok(content.staticSeoParagraphsAr.every((paragraph) => paragraph.trim().length >= 80), `${slug}: no empty or thin prerender paragraph`);
    assert.deepEqual(content.geoFaqItems, SERVICE_FAQ_ITEMS[slug], `${slug}: visible FAQ uses the canonical FAQ source`);
  }
});

test('SEO metadata catalog contains metadata, not a second editorial or FAQ copy source', () => {
  for (const entry of Object.values(SERVICE_SEO_CATALOG)) {
    assert.equal('staticContent' in entry, false);
  }
});
