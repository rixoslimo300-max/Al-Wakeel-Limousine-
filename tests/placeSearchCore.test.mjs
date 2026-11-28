import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSearchText,
  canonicalizePlaceAlias,
  buildPlaceSearchIdentity,
  sanitizePhotonFeatures,
} from '../workers/place-search/core.js';

test('normalizes Arabic variants and repeated whitespace consistently', () => {
  assert.equal(normalizeSearchText('  أَبْرَاج   قَمْرَايَة  '), 'ابراج قمرايه');
});

test('maps common Arabic and English Four Seasons spellings to one search identity', () => {
  const arabic = buildPlaceSearchIdentity({ query: 'فورسيزون', city: 'الإسكندرية' });
  const english = buildPlaceSearchIdentity({ query: 'Four Seasons', city: 'الاسكندريه' });
  assert.equal(arabic.keyMaterial, english.keyMaterial);
  assert.equal(arabic.canonicalQuery, 'four seasons');
});

test('keeps city in the cache identity to avoid mixing same-named places', () => {
  const alex = buildPlaceSearchIdentity({ query: 'Four Seasons', city: 'Alexandria' });
  const cairo = buildPlaceSearchIdentity({ query: 'Four Seasons', city: 'Cairo' });
  assert.notEqual(alex.keyMaterial, cairo.keyMaterial);
});

test('sanitizes Photon results and discards malformed coordinates', () => {
  const results = sanitizePhotonFeatures([
    {
      properties: { osm_type: 'R', osm_id: 123, name: 'Four Seasons', city: 'Alexandria', country: 'Egypt' },
      geometry: { coordinates: [29.9, 31.2] },
    },
    {
      properties: { name: 'Invalid Place' },
      geometry: { coordinates: ['bad', null] },
    },
  ]);

  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'R:123');
  assert.equal(results[0].latitude, 31.2);
  assert.equal(results[0].longitude, 29.9);
});
