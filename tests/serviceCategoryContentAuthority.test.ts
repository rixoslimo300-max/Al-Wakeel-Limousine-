import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_SERVICE_SLUGS, SERVICE_SEO_CATALOG } from '../src/data/seoCatalog.ts';
import { SERVICE_CATEGORIES_CONTENT } from '../src/data/serviceCategoriesContent.ts';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs.ts';

test('every service category has one authoritative content record shared by the app and prerender', () => {
  assert.deepEqual(ALL_SERVICE_SLUGS, Object.keys(SERVICE_CATEGORIES_CONTENT));
  for (const slug of ALL_SERVICE_SLUGS) {
    const content = SERVICE_CATEGORIES_CONTENT[slug];
    const seo = SERVICE_SEO_CATALOG[slug];
    assert.equal(content.slug, slug, `${slug}: content slug`);
    assert.equal(content.categoryKey, seo.key, `${slug}: category key parity`);
    assert.equal(content.titleAr, seo.nameAr, `${slug}: Arabic category name parity`);
    assert.equal(content.titleEn, seo.nameEn, `${slug}: English category name parity`);
    assert.equal(seo.path, `/services/${slug}`, `${slug}: canonical path`);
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
