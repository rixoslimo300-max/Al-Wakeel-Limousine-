import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEgyptGazetteer, normalizeGazetteerText } from '../scripts/build-egypt-gazetteer.mjs';

const metadata = {
  source: 'OpenStreetMap extract',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors',
  retrievedAt: '2026-12-07T00:00:00.000Z',
};

test('normalizes Arabic and Latin names consistently for indexing', () => {
  assert.equal(normalizeGazetteerText('أَبْرَاج قَمْرَايَة'), 'ابراج قمرايه');
  assert.equal(normalizeGazetteerText('  Marina   ٥ '), 'marina ٥');
});

test('imports only sourced Egypt point features and preserves bilingual names and provenance', () => {
  const result = buildEgyptGazetteer({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          osm_type: 'N', osm_id: 101, name: 'Smouha', 'name:ar': 'سموحة',
          'name:en': 'Smouha', alt_name: 'سموحه', city: 'Alexandria',
          country: 'Egypt', place: 'neighbourhood',
        },
        geometry: { type: 'Point', coordinates: [29.94, 31.21] },
      },
      {
        type: 'Feature',
        properties: { osm_type: 'N', osm_id: 102, name: 'Foreign', country: 'Libya' },
        geometry: { type: 'Point', coordinates: [25, 31] },
      },
    ],
  }, metadata);

  assert.equal(result.count, 1);
  assert.equal(result.places[0].id, 'N:101');
  assert.equal(result.places[0].nameAr, 'سموحة');
  assert.ok(result.places[0].aliases.includes('سموحه'));
  assert.equal(result.places[0].latitude, 31.21);
  assert.equal(result.places[0].provenance.license, 'ODbL-1.0');
  assert.equal(result.rejected.unverifiedCountry, 1);
});

test('rejects guessed, malformed, or out-of-country coordinates instead of emitting them', () => {
  const result = buildEgyptGazetteer({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { id: 'bad-geometry', name: 'No point', country: 'Egypt' }, geometry: null },
      { type: 'Feature', properties: { id: 'outside', name: 'Outside', country: 'Egypt' }, geometry: { type: 'Point', coordinates: [40, 31] } },
      { type: 'Feature', properties: { id: 'no-country', name: 'Unknown', city: 'Alexandria' }, geometry: { type: 'Point', coordinates: [29.9, 31.2] } },
    ],
  }, metadata);
  assert.equal(result.count, 0);
  assert.equal(result.rejected.invalidGeometry, 1);
  assert.equal(result.rejected.outsideEgypt, 1);
  assert.equal(result.rejected.unverifiedCountry, 1);
});

test('requires explicit source and license metadata', () => {
  assert.throws(() => buildEgyptGazetteer({ type: 'FeatureCollection', features: [] }, {
    source: 'OSM', attribution: '© contributors', retrievedAt: metadata.retrievedAt,
  }), /Missing provenance field: license/);
});

test('sorts records deterministically by source identifier', () => {
  const feature = (id, name) => ({
    type: 'Feature',
    properties: { id, name, country: 'Egypt' },
    geometry: { type: 'Point', coordinates: [29.9, 31.2] },
  });
  const result = buildEgyptGazetteer({
    type: 'FeatureCollection',
    features: [feature('z', 'Z'), feature('a', 'A')],
  }, metadata);
  assert.deepEqual(result.places.map((place) => place.id), ['a', 'z']);
});
