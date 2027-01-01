import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findGazetteerMatches,
  gazetteerCityKey,
  gazetteerEntryToFeature,
  normalizeSearchText,
  canonicalizePlaceAlias,
  buildPlaceSearchIdentity,
  sanitizePhotonFeatures,
  getEgyptianPlaceSearchVariants,
  expandEgyptianPlaceQuery,
  normalizeForTypoSearch,
  typoAwareTokenScore,
  rankPlaceCandidates,
  isBarePlaceQuery,
  isPlaceNameQuery,
  placeTypePriority,
  stripSpatialFiller,
  filterToVerifiedVenueMatches,
} from '../workers/place-search/core.js';
import { GAZETTEER } from '../workers/place-search/gazetteer.js';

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

test('rejects coordinates outside Egypt and results without explicit Egyptian country evidence', () => {
  const results = sanitizePhotonFeatures([
    {
      properties: { name: 'Alexandria', city: 'Alexandria', country: 'Egypt' },
      geometry: { coordinates: [29.9, 31.2] },
    },
    {
      properties: { name: 'Foreign place', city: 'Libya', country: 'Libya' },
      geometry: { coordinates: [25.0, 31.0] },
    },
    {
      properties: { name: 'Unverified country', city: 'Unknown' },
      geometry: { coordinates: [29.9, 31.2] },
    },
    {
      properties: { name: 'Outside national bounds', country: 'Egypt' },
      geometry: { coordinates: [40.0, 31.2] },
    },
  ]);

  assert.equal(results.length, 1);
  assert.equal(results[0].name, 'Alexandria');
});

test('canonicalizes official and colloquial Egyptian district aliases into a shared search identity', () => {
  const arabic = buildPlaceSearchIdentity({ query: 'سموحة', lang: 'ar' });
  const latin = buildPlaceSearchIdentity({ query: 'Smouha', lang: 'en' });
  assert.equal(arabic.canonicalQuery, 'smouha alexandria');
  assert.equal(arabic.canonicalCity, 'alexandria');
  assert.equal(arabic.keyMaterial, latin.keyMaterial);
});

test('keeps Kafr Abdo Roushdy distinct from the broader Kafr Abdo locality alias', () => {
  assert.equal(expandEgyptianPlaceQuery('كفر عبده رشدي').canonicalQuery, 'kafr abdo roushdy alexandria');
  assert.equal(expandEgyptianPlaceQuery('كفر عبده').canonicalQuery, 'kafr abdo alexandria');
  assert.equal(expandEgyptianPlaceQuery('kafr abdo rushdy').canonicalQuery, 'kafr abdo roushdy alexandria');
});

test('preserves the Roushdy qualifier in Kafr Abdo Arabic and Latin search variants', () => {
  const variants = getEgyptianPlaceSearchVariants('كفر عبده رشدي');
  assert.ok(variants.length >= 2);
  assert.ok(variants.every((variant) => variant.includes('رشدي') || variant.includes('roushdy') || variant.includes('rushdy')));
  assert.ok(variants.every((variant) => variant.includes('alexandria')));
  assert.equal(variants[0], 'kafr abdo roushdy alexandria');
});

test('expands Egyptian neighborhood searches to Arabic and Latin fallback variants', () => {
  const variants = getEgyptianPlaceSearchVariants('tahrir square cairo');
  assert.ok(variants.length >= 2 && variants.length <= 3);
  assert.ok(variants.includes('tahrir square cairo'));
  assert.ok(variants.some((variant) => variant.includes('التحرير')));
});

test('supports incomplete neighborhood aliases while the customer is typing', () => {
  assert.equal(getEgyptianPlaceSearchVariants('smouh')[0], 'smouha alexandria');
  assert.equal(getEgyptianPlaceSearchVariants('tahrir')[0], 'tahrir square cairo');
});

test('retains city context when a district alias is translated', () => {
  const variants = getEgyptianPlaceSearchVariants('tahrir square cairo');
  assert.ok(variants.some((variant) => variant.includes('ميدان التحرير cairo')));
  assert.ok(variants.every((variant) => variant.includes('cairo')));
});

test('preserves street and gate context in every Arabic and Latin alias fallback', () => {
  const variants = getEgyptianPlaceSearchVariants('سموحة شارع فوزي معاذ');
  assert.ok(variants.length >= 2 && variants.length <= 3);
  assert.ok(variants.every((variant) => variant.includes('شارع فوزي معاذ')));
  assert.ok(variants.some((variant) => variant.includes('سموحه')));
  assert.ok(variants.some((variant) => variant.includes('smouha')));
});

test('keeps Marina 5 gate details while normalizing the resort name', () => {
  const variants = getEgyptianPlaceSearchVariants('مارينا 5 بوابة 5');
  assert.ok(variants.every((variant) => variant.includes('بوابه 5')));
  assert.equal(variants[0], 'marina 5 north coast egypt بوابه 5');
});

test('keeps North Coast context for Ras El Hekma fallback spellings', () => {
  const variants = getEgyptianPlaceSearchVariants('راس الحكمة');
  assert.ok(variants.every((variant) => variant.includes('north coast')));
  assert.ok(variants.some((variant) => variant.includes('راس الحكمه')));
});

test('does not duplicate the North Coast suffix in resort aliases', () => {
  const variants = getEgyptianPlaceSearchVariants('marina north coast');
  assert.ok(variants.some((variant) => variant === 'مارينا الساحل north coast egypt'));
  assert.ok(variants.every((variant) => !variant.includes('north coast north coast')));
});

test('normalizes North Coast resort names without dropping the resort context', () => {
  const variants = getEgyptianPlaceSearchVariants('هاسيندا باي بوابة 2');
  assert.equal(variants[0], 'hacienda bay north coast egypt بوابه 2');
  assert.ok(variants.every((variant) => variant.includes('بوابه 2')));
  assert.ok(variants.some((variant) => variant.includes('هاسيندا باي')));
});

test('normalizes common Arabic orthographic variants and Arabizi forms for matching', () => {
  assert.equal(normalizeForTypoSearch('El Ma3adi'), normalizeForTypoSearch('المعادي'));
  assert.equal(normalizeForTypoSearch('الاسكندريه'), normalizeForTypoSearch('الإسكندرية'));
});
test('fuzzy token scoring tolerates one insertion, deletion, substitution and adjacent transposition', () => {
  assert.ok(typoAwareTokenScore('smouha','smouh') > 0);
  assert.ok(typoAwareTokenScore('alexandria','alexandira') > 0);
  assert.ok(typoAwareTokenScore('marassi','marassi') === 1);
  assert.ok(typoAwareTokenScore('tahrri','tahrir') > 0);
});
test('ranks the closest misspelled locality above unrelated candidates', () => {
  const ranked=rankPlaceCandidates([
    {id:'wrong',name:'Miami',address:'Miami Alexandria Egypt',city:'Alexandria',state:'Alexandria',country:'Egypt'},
    {id:'right',name:'Smouha',address:'Smouha Alexandria Egypt',city:'Alexandria',state:'Alexandria',country:'Egypt'},
  ],'smouhha');
  assert.equal(ranked[0].id,'right');
});


test('prioritizes Alexandria, then Cairo, then other matching localities by distance from Alexandria', () => {
  const candidates = [
    { id: 'arish', name: 'Cleopatra', city: 'El Arish', state: 'North Sinai', latitude: 31.13, longitude: 33.8 },
    { id: 'matruh', name: 'Cleopatra', city: 'Marsa Matruh', state: 'Matrouh Governorate', latitude: 31.35, longitude: 27.24 },
    { id: 'suez', name: 'Cleopatra', city: 'Suez', state: 'Suez Governorate', latitude: 29.97, longitude: 32.55 },
    { id: 'cairo', name: 'Cleopatra', city: 'Cairo', state: 'Cairo Governorate', latitude: 30.04, longitude: 31.24 },
    { id: 'alex', name: 'Cleopatra', city: 'Alexandria', state: 'Alexandria Governorate', latitude: 31.2, longitude: 29.92 },
  ];
  const ranked = rankPlaceCandidates(candidates, 'Cleopatra');
  assert.deepEqual(ranked.map((candidate) => candidate.id), ['alex', 'cairo', 'matruh', 'suez', 'arish']);
});

test('uses governorate evidence to keep Alexandria first even when the locality is a district', () => {
  const ranked = rankPlaceCandidates([
    { id: 'cairo', name: 'Cleopatra', city: 'Cleopatra', state: 'Cairo Governorate', latitude: 30.04, longitude: 31.24 },
    { id: 'alex', name: 'Cleopatra', city: 'Cleopatra', state: 'Alexandria Governorate', latitude: 31.2, longitude: 29.92 },
  ], 'Cleopatra');
  assert.equal(ranked[0].id, 'alex');
});


test('keeps Borg El Arab outside the Alexandria-city priority tier when only its governorate matches', () => {
  const ranked = rankPlaceCandidates([
    { id: 'borg', name: 'Cleopatra', city: 'Borg El Arab', state: 'Alexandria Governorate', latitude: 30.93, longitude: 29.69 },
    { id: 'alex', name: 'Cleopatra', city: 'Alexandria', state: 'Alexandria Governorate', latitude: 31.2, longitude: 29.92 },
    { id: 'cairo', name: 'Cleopatra', city: 'Cairo', state: 'Cairo Governorate', latitude: 30.04, longitude: 31.24 },
  ], 'Cleopatra');
  assert.deepEqual(ranked.map((candidate) => candidate.id), ['alex', 'cairo', 'borg']);
});


test('explicit city typed by the customer takes precedence over the opposite endpoint context', () => {
  const explicit = buildPlaceSearchIdentity({ query: 'Cleopatra Suez', city: 'Alexandria' });
  assert.equal(explicit.canonicalCity, 'suez');
  assert.equal(explicit.canonicalQuery, 'cleopatra');

  const contextOnly = buildPlaceSearchIdentity({ query: 'Cleopatra', city: 'Alexandria' });
  assert.equal(contextOnly.canonicalCity, 'alexandria');
  assert.equal(contextOnly.canonicalQuery, 'cleopatra');
});

// Alexandria customers type bare neighbourhood names, often in Arabic, and the
// provider returns businesses and sports venues that share the name. A place
// record must win there, while a venue query must still return the venue.
const placeFeature = (id, name, category, extra = {}) => ({
  id,
  name,
  address: extra.address ?? 'الإسكندرية, مصر',
  city: extra.city ?? 'الإسكندرية',
  state: 'الإسكندرية',
  country: 'مصر',
  latitude: extra.latitude ?? 31.2156,
  longitude: extra.longitude ?? 29.9553,
  category,
});

test('a neighbourhood outranks a sports venue when the customer types only the place name', () => {
  const ranked = rankPlaceCandidates([
    placeFeature('venue', 'field hockey smouha', 'amenity.pitch', { address: 'شارع 38, الإسكندرية, مصر' }),
    placeFeature('district', 'Smouha City', 'place.neighbourhood'),
  ], 'سموحة الإسكندرية');

  assert.equal(ranked[0].id, 'district');
});

test('a district outranks a restaurant for a bare neighbourhood name', () => {
  const ranked = rankPlaceCandidates([
    placeFeature('burger', 'Buffalo Burger - Alex Sidi Gaber', 'amenity.fast_food'),
    placeFeature('suburb', 'سيدي جابر', 'place.suburb'),
  ], 'سيدي جابر');

  assert.equal(ranked[0].id, 'suburb');
});

test('a venue query still returns the venue ahead of the locality it sits in', () => {
  const ranked = rankPlaceCandidates([
    placeFeature('locality', 'المندرة', 'place.neighbourhood'),
    placeFeature('beach', 'شاطئ المندرة', 'amenity.beach'),
  ], 'شاطئ المندرة');

  assert.equal(ranked[0].id, 'beach');
});

test('an address query keeps its street and house result ahead of the district', () => {
  const ranked = rankPlaceCandidates([
    placeFeature('district', 'سموحة', 'place.neighbourhood'),
    placeFeature('house', '12 شارع فوزي معاذ سموحة', 'building.residential', { address: '12 شارع فوزي معاذ, الإسكندرية, مصر' }),
  ], '12 شارع فوزي معاذ سموحة');

  assert.equal(ranked[0].id, 'house');
});

test('a place type is only preferred for bare place names', () => {
  assert.equal(isBarePlaceQuery('سموحة'), true);
  assert.equal(isBarePlaceQuery('سيدي جابر'), true);
  assert.equal(isBarePlaceQuery('شاطئ المندرة'), false);
  assert.equal(isBarePlaceQuery('فندق فور سيزونز'), false);
  assert.equal(isBarePlaceQuery('مطار برج العرب'), false);
});

test('Geoapify place categories outrank a venue for a bare place name', () => {
  const ranked = rankPlaceCandidates([
    placeFeature('pitch', 'field hockey smouha', 'sport.pitch'),
    placeFeature('place', 'Smouha', 'populated_place'),
  ], 'سموحة الإسكندرية');

  assert.equal(ranked[0].id, 'place');
  assert.equal(placeTypePriority('populated_place'), 0);
  assert.equal(placeTypePriority('sport.pitch'), 2);
  assert.equal(placeTypePriority('place.neighbourhood'), 0);
});

test('the administrative pass covers two-word neighbourhood names but not venues or addresses', () => {
  assert.equal(isPlaceNameQuery('سيدي جابر', 'الإسكندرية'), true);
  assert.equal(isPlaceNameQuery('كفر عبده', 'الإسكندرية'), true);
  assert.equal(isPlaceNameQuery('سموحة', 'الإسكندرية'), true);
  // A venue word still turns it off.
  assert.equal(isPlaceNameQuery('شاطئ المندرة', 'الإسكندرية'), false);
  assert.equal(isPlaceNameQuery('فندق فور سيزونز', 'الإسكندرية'), false);
  // A street number means an address, not a neighbourhood.
  assert.equal(isPlaceNameQuery('12 شارع فوزي معاذ', 'الإسكندرية'), false);
  // Four words is a description, not a name.
  assert.equal(isPlaceNameQuery('شارع التسعين الشمالي التجمع', 'القاهرة'), false);
  // The city itself never counts as part of the name.
  assert.equal(isPlaceNameQuery('سيدي جابر الإسكندرية', 'الإسكندرية'), true);
});


test('the local gazetteer answers the district spellings the providers miss', () => {
  const arabic = findGazetteerMatches('سموحة', '', GAZETTEER);
  assert.equal(arabic.length, 1);
  assert.equal(arabic[0].name, 'سموحة');
  assert.equal(arabic[0].city, 'الإسكندرية');
  assert.equal(findGazetteerMatches('سموحه', '', GAZETTEER)[0].name, 'سموحة');
  assert.equal(findGazetteerMatches('Smouha', '', GAZETTEER)[0].name, 'سموحة');
});

test('El Alamein and New Alamein stay two different places', () => {
  const old = findGazetteerMatches('العلمين', '', GAZETTEER);
  const fresh = findGazetteerMatches('العلمين الجديدة', '', GAZETTEER);
  assert.equal(old.length, 1);
  assert.equal(fresh.length, 1);
  assert.notEqual(old[0].id, fresh[0].id);
  assert.ok(fresh[0].latitude > old[0].latitude);
});

test('an ambiguous name returns every city instead of guessing one', () => {
  const matches = findGazetteerMatches('الزهور', '', GAZETTEER);
  const cities = matches.map((entry) => entry.city).sort();
  assert.deepEqual(cities, ['الإسكندرية', 'بورسعيد']);
});

test('an explicit city narrows the match and a wrong city returns nothing', () => {
  assert.equal(findGazetteerMatches('محطة مصر', 'القاهرة', GAZETTEER)[0].name, 'محطة مصر رمسيس');
  assert.equal(findGazetteerMatches('سموحة الإسكندرية', '', GAZETTEER)[0].name, 'سموحة');
  assert.deepEqual(findGazetteerMatches('سموحة القاهرة', '', GAZETTEER), []);
});

test('a landmark whose name ends with a city name still matches whole', () => {
  assert.equal(findGazetteerMatches('مكتبة الإسكندرية', '', GAZETTEER)[0].name, 'مكتبة الإسكندرية');
});

test('a house number or an unknown name never becomes a gazetteer place', () => {
  assert.deepEqual(findGazetteerMatches('27 شارع سوريا، المهندسين، القاهرة', '', GAZETTEER), []);
  assert.deepEqual(findGazetteerMatches('فندق سموحة', '', GAZETTEER), []);
});

test('gazetteer features carry their precision so an area is never an exact point', () => {
  const district = gazetteerEntryToFeature(GAZETTEER.find((entry) => entry.name === 'سموحة'));
  assert.equal(district.precision, 'approximate');
  assert.equal(district.address, 'منطقة الإسكندرية');
  assert.equal(district.source, 'gazetteer');
  const library = gazetteerEntryToFeature(GAZETTEER.find((entry) => entry.name === 'مكتبة الإسكندرية'));
  assert.equal(library.precision, 'exact');
  assert.ok(library.latitude > 31 && library.longitude > 29);
});

// The booking form lists these Alexandria neighbourhoods, and the providers
// answered them with nothing, with the city centre point, or with a shop of the
// same name. Each one is answered by its own verified record instead.
const ALEXANDRIA_DIRECTORY_DISTRICTS = [
  'أبيس', 'مرغم', 'القباري', 'الكينج مريوط', 'المهاجرين', 'صفر', 'العجمي', 'الورديان',
];

test('every listed Alexandria neighbourhood resolves to its own verified record', () => {
  for (const name of ALEXANDRIA_DIRECTORY_DISTRICTS) {
    const matches = findGazetteerMatches(name, 'الإسكندرية', GAZETTEER);
    assert.equal(matches.length, 1, name);
    const [entry] = matches;
    assert.equal(entry.city, 'الإسكندرية', name);
    assert.equal(entry.precision, 'approximate', name);
    assert.ok(entry.latitude > 30.9 && entry.latitude < 31.35, name + ' latitude');
    assert.ok(entry.longitude > 29.6 && entry.longitude < 30.15, name + ' longitude');
    const feature = gazetteerEntryToFeature(entry);
    assert.equal(feature.source, 'gazetteer', name);
    assert.equal(feature.precision, 'approximate', name);
  }
});

test('a listed neighbourhood answers with or without the city hint, and never swallows an address', () => {
  assert.equal(findGazetteerMatches('أبيس', '', GAZETTEER)[0].name, 'أبيس');
  assert.equal(findGazetteerMatches('الورديان', 'الإسكندرية', GAZETTEER)[0].name, 'الورديان');
  // An extra word is an address the providers still have to resolve.
  assert.deepEqual(findGazetteerMatches('شارع أبيس', '', GAZETTEER), []);
  assert.deepEqual(findGazetteerMatches('أبيس 12', '', GAZETTEER), []);
});

test('the districts the providers answered with a shop resolve to their own record', () => {
  const expected = {
    'لوران': { id: 'wikidata:Q4119403', latitude: 31.248011 },
    'بولكلي': { id: 'wikidata:Q4939716', latitude: 31.233 },
    'زيزينيا': { id: 'wikidata:Q4518887', latitude: 31.2354 },
    'كليوباترا': { id: 'N:14144896611', latitude: 31.2227954 },
  };
  for (const [name, want] of Object.entries(expected)) {
    const matches = findGazetteerMatches(name, 'الإسكندرية', GAZETTEER);
    assert.equal(matches.length, 1, name);
    assert.equal(matches[0].id, want.id, name);
    assert.equal(matches[0].precision, 'approximate', name);
    assert.ok(Math.abs(matches[0].latitude - want.latitude) < 0.0001, name);
  }
});

test('the Cairo districts the providers miss resolve to their own record', () => {
  const expected = {
    'القاهرة': { id: 'N:271613766', latitude: 30.0443879 },
    'مصر القديمة': { id: 'N:324283021', latitude: 30.0072008 },
    'السيدة زينب': { id: 'N:324283307', latitude: 30.0273241 },
    'المعصرة': { id: 'N:331877496', latitude: 29.9091281 },
    'الشرابية': { id: 'N:384309616', latitude: 30.079173 },
    'حدائق القبة': { id: 'N:768551981', latitude: 30.0821784 },
    'الأميرية': { id: 'N:768590265', latitude: 30.1000001 },
    'المقطم': { id: 'W:714742689', latitude: 30.0167699 },
    'الساحل': { id: 'R:23180528', latitude: 30.0920286 },
    'الموسكي': { id: 'wikidata:Q4165826', latitude: 30.0508333 },
    'وسط البلد': { id: 'wikidata:Q2933230', latitude: 30.0475 },
    'التبين': { id: 'wikidata:Q4164256', latitude: 29.77324 },
    'الوايلي': { id: 'wikidata:Q4166102', latitude: 30.0722222 },
    'منشأة ناصر': { id: 'wikidata:Q1891140', latitude: 30.0322 },
    'المرج': { id: 'wikidata:Q4115213', latitude: 30.1583 },
    'الحسين': { id: 'wikidata:Q12186434', latitude: 30.0479675 },
    'الزاوية الحمراء': { id: 'wikidata:Q5668322', latitude: 30.095638 },
    'بولاق أبو العلا': { id: 'wikidata:Q1003523', latitude: 30.053 },
  };
  for (const [name, want] of Object.entries(expected)) {
    const matches = findGazetteerMatches(name, 'القاهرة', GAZETTEER);
    assert.equal(matches.length, 1, name);
    assert.equal(matches[0].id, want.id, name);
    assert.equal(matches[0].city, 'القاهرة', name);
    assert.equal(matches[0].precision, 'approximate', name);
    assert.ok(Math.abs(matches[0].latitude - want.latitude) < 0.0001, name);
    assert.ok(matches[0].latitude > 29.7 && matches[0].latitude < 30.2, name + ' latitude');
    assert.ok(matches[0].longitude > 31.2 && matches[0].longitude < 31.5, name + ' longitude');
  }
  // The Giza district keeps its own name: a bare «بولاق» is not this record.
  assert.deepEqual(findGazetteerMatches('بولاق', 'القاهرة', GAZETTEER), []);
});

test('the 6 October records that two sources confirm answer locally', () => {
  const kept = {
    '6 أكتوبر': 'N:299523927',
    'الحي الرابع': 'N:1160384358',
    'الأشجار': 'N:670235344',
    'مدينة الإنتاج الإعلامي': 'N:2665924496',
  };
  for (const [name, id] of Object.entries(kept)) {
    const matches = findGazetteerMatches(name, '6 أكتوبر', GAZETTEER);
    assert.equal(matches.length, 1, name);
    assert.equal(matches[0].id, id, name);
    assert.equal(matches[0].city, '6 أكتوبر', name);
    assert.equal(matches[0].precision, 'approximate', name);
    assert.ok(matches[0].latitude > 29.85 && matches[0].latitude < 30.05, name + ' latitude');
    assert.ok(matches[0].longitude > 30.85 && matches[0].longitude < 31.1, name + ' longitude');
  }
  assert.equal(findGazetteerMatches('السادس من أكتوبر', '6 أكتوبر', GAZETTEER)[0].name, '6 أكتوبر');
});

test('a name only one source confirms is not answered locally', () => {
  // Still out after the 2027-01-01 restoration: each of these has one source
  // only, so it stays out until a second independent one shows up.
  for (const name of ['سيدي بشر بحري', 'سيدي بشر قبلي', 'زاوية عبد القادر']) {
    assert.deepEqual(findGazetteerMatches(name, 'الإسكندرية', GAZETTEER), [], name);
  }
});

test('no two gazetteer records claim the same name in the same city', () => {
  const seen = new Map();
  for (const entry of GAZETTEER) {
    const key = normalizeForTypoSearch(entry.name) + '|' + gazetteerCityKey(entry.city);
    assert.ok(!seen.has(key), `duplicate gazetteer record: ${entry.name} in ${entry.city}`);
    seen.set(key, entry.id);
  }
});

test('the cache key carries the resolver version so an older answer is never served', () => {
  const identity = buildPlaceSearchIdentity({ query: 'القباري', city: 'الإسكندرية' });
  assert.match(identity.keyMaterial, /^place-search-v14\|/);
});

test('every gazetteer record keeps its OpenStreetMap provenance', () => {
  for (const entry of GAZETTEER) {
    assert.match(entry.id, /^([NWR]:\d+|wikidata:Q\d+)$/, entry.name);
    assert.ok(Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude), entry.name);
    assert.ok(entry.city, entry.name);
    assert.ok(['exact', 'approximate'].includes(entry.precision), entry.name);
  }
});

// Customers describe where a place is instead of naming it. The describing
// words must not reach the geocoder, but they must not lose the query either.
test('drops describing words so the named place is what gets searched', () => {
  assert.equal(stripSpatialFiller('ورا مول العرب'), 'مول العرب');
  assert.equal(stripSpatialFiller('قريب من محطة مصر'), 'محطه مصر');
  assert.equal(stripSpatialFiller('behind mall of arabia'), 'mall of arabia');
  assert.equal(stripSpatialFiller('مول العرب'), '');
  assert.equal(stripSpatialFiller('شارع الجيش'), '');
});

test('searches the named place first and keeps the full wording as a fallback', () => {
  const variants = getEgyptianPlaceSearchVariants('ورا مول العرب');
  assert.equal(variants[0], 'مول العرب');
  assert.ok(variants.includes('ورا مول العرب'));
});

// "مول العرب" in 6 October is the mall the customer means. A differently named
// mall that happens to be closer to Alexandria must not outrank it.
test('an exactly named venue beats a closer venue with a different name', () => {
  const ranked = rankPlaceCandidates([
    { id: 'sadat', name: 'مول الرباعية', city: 'مدينة السادات', state: 'المنوفية', latitude: 30.37, longitude: 30.53 },
    { id: 'mall', name: 'مول العرب', city: 'الجيزة', state: 'الجيزة', latitude: 29.97, longitude: 30.93 },
  ], 'مول العرب');
  assert.equal(ranked[0].id, 'mall');
});

// A mall's car park carries the mall's name, so it used to answer for the mall.
test('the venue outranks its own car park, unless parking is what was asked for', () => {
  const candidates = [
    { id: 'parking', name: 'ساحة انتظار مول العرب', category: 'parking.cars', city: 'السادس من أكتوبر', state: 'الجيزة', latitude: 29.9724, longitude: 30.9436 },
    { id: 'mall', name: 'مول العرب', category: 'commercial.shopping_mall', city: 'أكتوبر هيلز', state: 'الجيزة', latitude: 29.9719, longitude: 30.9419 },
  ];
  assert.equal(rankPlaceCandidates(candidates, 'مول العرب 6 اكتوبر')[0].id, 'mall');
  // Asking for the parking keeps it in the answer instead of being pushed down.
  assert.ok(rankPlaceCandidates(candidates, 'موقف مول العرب').slice(0, 2).some((f) => f.id === 'parking'));
});

// A clearly named venue must be the venue that was named.
test('a different shop sharing the business type is not offered as a match', () => {
  const features = [
    { id: 'other', name: 'حلواني لابوار', city: 'الإسكندرية', address: 'شارع اللواء محمد فوزي معاذ, الإسكندرية', category: 'confectionery' },
    { id: 'city', name: 'الإسكندرية', city: 'الإسكندرية', address: 'الإسكندرية, مصر', category: 'amenity' },
  ];
  assert.deepEqual(filterToVerifiedVenueMatches(features, 'حلواني صابر الابراهيميه'), []);
  const real = { id: 'saber', name: 'حلواني صابر', city: 'الإسكندرية', address: 'شارع عمر زعفان, الإبراهيمية', category: 'confectionery' };
  assert.deepEqual(filterToVerifiedVenueMatches([real, ...features], 'حلواني صابر الابراهيميه').map((f) => f.id), ['saber']);
});

test('a different branch of the same brand is not offered for the branch that was named', () => {
  const alex = { id: 'alex', name: 'Four Seasons', city: 'الإسكندرية', address: 'طريق الجيش, الإسكندرية', category: 'accommodation.hotel' };
  const cairo = { id: 'cairo', name: 'فندق فور سيزون نايل بلازا القاهره', city: 'القاهرة', address: 'كورنيش النيل, القاهرة', category: 'accommodation.hotel' };
  assert.deepEqual(filterToVerifiedVenueMatches([alex, cairo], 'فور سيزونز نايل بلازا').map((f) => f.id), ['cairo']);
  // Naming only the brand still finds the branch that carries the brand name.
  assert.deepEqual(filterToVerifiedVenueMatches([alex, cairo], 'فور سيزونز').map((f) => f.id), ['alex', 'cairo']);
});

test('the venue keeps its own name query and street addresses are left alone', () => {
  const mall = { id: 'mall', name: 'مول العرب', city: 'الجيزة', address: 'محور 26 يوليو, الجيزة', category: 'commercial.shopping_mall' };
  const parking = { id: 'parking', name: 'ساحة انتظار مول العرب', city: 'الجيزة', address: 'شارع جمال عبد الناصر, الجيزة', category: 'parking.cars' };
  assert.deepEqual(filterToVerifiedVenueMatches([mall, parking], 'مول العرب 6 اكتوبر').map((f) => f.id), ['mall', 'parking']);
  const street = { id: 'street', name: 'شارع فؤاد ابراهيم جرجس', city: 'الإسكندرية', address: '12, شارع فؤاد, الإسكندرية', category: 'house' };
  assert.deepEqual(filterToVerifiedVenueMatches([street], '12 شارع فؤاد، سموحة').map((f) => f.id), ['street']);
});

// 2027-01-01: the places the providers answered wrong. «مطار برج العرب» used to
// come back as the airport road, and «فورسيزونز» as a hotel in Cairo.
test('the airport a customer names is the airport, not the airport road', () => {
  const airport = findGazetteerMatches('مطار برج العرب', '', GAZETTEER);
  assert.equal(airport.length, 1);
  assert.equal(airport[0].name, 'مطار الإسكندرية الدولي');
  assert.equal(airport[0].precision, 'exact');
  assert.equal(airport[0].category, 'aeroway.aerodrome');
  // The aerodrome point, not the city centre or the airport road.
  assert.ok(Math.abs(airport[0].latitude - 30.914) < 0.02, String(airport[0].latitude));
  assert.ok(Math.abs(airport[0].longitude - 29.692) < 0.02, String(airport[0].longitude));
  // The town of برج العرب stays the town.
  assert.ok(findGazetteerMatches('برج العرب', '', GAZETTEER).every((entry) => entry.name !== 'مطار الإسكندرية الدولي'));
});

test('the four airports and the Cairo terminals resolve by the names customers type', () => {
  const expected = [
    ['مطار برج العرب', 'مطار الإسكندرية الدولي'],
    ['مطار برج العرب الدولى', 'مطار الإسكندرية الدولي'],
    ['مطار الاسكندرية الدولي', 'مطار الإسكندرية الدولي'],
    ['Borg El Arab Airport', 'مطار الإسكندرية الدولي'],
    ['HBE', 'مطار الإسكندرية الدولي'],
    ['مطار القاهرة', 'مطار القاهرة الدولي'],
    ['Cairo Airport', 'مطار القاهرة الدولي'],
    ['مطار القاهرة الدولى مبنى 3', 'مطار القاهرة الدولي - مبنى 3'],
    ['مبنى 2 مطار القاهرة', 'مطار القاهرة الدولي - مبنى 2'],
    ['Terminal 1 Cairo Airport', 'مطار القاهرة الدولي - مبنى 1'],
    ['مطار سفنكس', 'مطار سفنكس الدولي'],
    ['SPX', 'مطار سفنكس الدولي'],
    ['مطار العلمين', 'مطار العلمين الدولي'],
    ['DBB', 'مطار العلمين الدولي'],
  ];
  for (const [typed, name] of expected) {
    assert.equal(findGazetteerMatches(typed, '', GAZETTEER)[0]?.name, name, `typing ${typed}`);
  }
});

test('an airport keeps its name when the form is working in another city', () => {
  assert.equal(findGazetteerMatches('مطار القاهرة', 'الإسكندرية', GAZETTEER)[0]?.name, 'مطار القاهرة الدولي');
  assert.equal(findGazetteerMatches('مطار العلمين', 'الإسكندرية', GAZETTEER)[0]?.name, 'مطار العلمين الدولي');
});

test('Four Seasons resolves to San Stefano in Alexandria, not to a Cairo hotel', () => {
  assert.equal(findGazetteerMatches('فورسيزونز', 'الإسكندرية', GAZETTEER)[0]?.name, 'فورسيزونز سان ستيفانو');
  assert.equal(findGazetteerMatches('Four Seasons Alexandria', '', GAZETTEER)[0]?.name, 'فورسيزونز سان ستيفانو');
  assert.equal(findGazetteerMatches('فورسيزونز سان ستيفانو', '', GAZETTEER)[0]?.city, 'الإسكندرية');
  // A Cairo hotel keeps its own name, even when the form is working in Alexandria.
  assert.equal(findGazetteerMatches('فورسيزونز نايل بلازا', 'الإسكندرية', GAZETTEER)[0]?.name, 'فورسيزونز نايل بلازا');
  // With Cairo context the same word means the Cairo hotel.
  assert.equal(findGazetteerMatches('فورسيزونز', 'القاهرة', GAZETTEER)[0]?.name, 'فورسيزونز نايل بلازا');
});

test('the hotels and landmarks customers name carry a real point and their own city', () => {
  const expected = [
    ['سان جيوفاني', 'الإسكندرية'],
    ['هلنان فلسطين', 'الإسكندرية'],
    ['شيراتون المنتزه', 'الإسكندرية'],
    ['هيلتون كورنيش الإسكندرية', 'الإسكندرية'],
    ['سيسيل', 'الإسكندرية'],
    ['ماريوت الزمالك', 'القاهرة'],
    ['كمبينسكي النيل', 'القاهرة'],
    ['رمسيس هيلتون', 'القاهرة'],
    ['مينا هاوس', 'الجيزة'],
    ['جرين بلازا مول', 'الإسكندرية'],
    ['محطة سيدي جابر', 'الإسكندرية'],
    ['جامعة فاروس', 'الإسكندرية'],
    ['الأكاديمية العربية للعلوم والتكنولوجيا', 'الإسكندرية'],
    ['مستشفى الشاطبي الجامعي', 'الإسكندرية'],
    ['هاسيندا وايت', 'الساحل الشمالي'],
  ];
  for (const [typed, city] of expected) {
    const match = findGazetteerMatches(typed, '', GAZETTEER)[0];
    assert.ok(match, `typing ${typed} found nothing`);
    assert.equal(match.city, city, `typing ${typed}`);
    assert.equal(match.precision, 'exact', typed);
    assert.ok(Number.isFinite(match.latitude) && Number.isFinite(match.longitude), typed);
  }
});

// 2027-01-01, second pass: the provider returns no feature at all for these
// names, so the local record is the only answer. The points are the malls' and
// the compound's own OpenStreetMap elements (R:13478008, W:83811548,
// W:290142873), read on 2027-01-01.
test('the malls and the North Coast compound the providers miss resolve from the gazetteer', () => {
  const expected = [
    ['مول مصر', '6 أكتوبر', 'الجيزة', 29.972, 31.017],
    ['مول العرب', '6 أكتوبر', 'الجيزة', 30.007, 30.976],
    ['هاسيندا باي', 'الساحل الشمالي', 'مطروح', 30.946, 28.792],
  ];
  for (const [typed, city, governorate, latitude, longitude] of expected) {
    const match = findGazetteerMatches(typed, '', GAZETTEER)[0];
    assert.ok(match, `typing ${typed} found nothing`);
    assert.equal(match.city, city, `typing ${typed}`);
    assert.equal(match.governorate, governorate, `typing ${typed}`);
    assert.equal(match.precision, 'exact', typed);
    assert.ok(Math.abs(match.latitude - latitude) < 0.01, `${typed} latitude ${match.latitude}`);
    assert.ok(Math.abs(match.longitude - longitude) < 0.01, `${typed} longitude ${match.longitude}`);
  }
  // The city the form is working in cannot hide a mall that belongs to one place.
  assert.equal(findGazetteerMatches('مول مصر', 'الإسكندرية', GAZETTEER)[0]?.name, 'مول مصر');
  assert.equal(findGazetteerMatches('مول العرب', '6 أكتوبر', GAZETTEER)[0]?.name, 'مول العرب');
  assert.equal(findGazetteerMatches('هاسيندا باي', 'الساحل الشمالي', GAZETTEER)[0]?.name, 'هاسيندا باي');
  // The names customers type in Latin, and the complex's other name.
  assert.equal(findGazetteerMatches('Mall of Egypt', '', GAZETTEER)[0]?.name, 'مول مصر');
  assert.equal(findGazetteerMatches('Mall of Arabia', '', GAZETTEER)[0]?.name, 'مول العرب');
  assert.equal(findGazetteerMatches('Hacienda Bay', '', GAZETTEER)[0]?.name, 'هاسيندا باي');
  assert.equal(findGazetteerMatches('سان ستيفانو جراند بلازا', '', GAZETTEER)[0]?.name, 'مول سان ستيفانو');
  assert.equal(findGazetteerMatches('San Stefano Grand Plaza', '', GAZETTEER)[0]?.name, 'مول سان ستيفانو');
});

test('the bare «مطار الاسكندرية» is the airport, not the airport road', () => {
  const match = findGazetteerMatches('مطار الاسكندرية', '', GAZETTEER)[0];
  assert.equal(match?.name, 'مطار الإسكندرية الدولي');
  assert.equal(match?.governorate, 'الإسكندرية');
  assert.equal(findGazetteerMatches('مطار الإسكندرية', '', GAZETTEER)[0]?.name, 'مطار الإسكندرية الدولي');
  // The governorate the customer typed cannot move the airport out of Alexandria.
  assert.equal(findGazetteerMatches('مطار برج العرب', 'مطروح', GAZETTEER)[0]?.governorate, 'الإسكندرية');
});

test('the search identity carries the cache generation that answers these places', () => {
  // The stored answer for these names used to be the provider's empty one. The
  // key carries the resolver generation so that answer is never served again.
  const identity = buildPlaceSearchIdentity({ query: 'مول مصر', city: '6 أكتوبر' });
  assert.ok(
    identity.keyMaterial.startsWith('place-search-v14|'),
    `the cache key must carry the new generation: ${identity.keyMaterial}`
  );
});

// 2027-01-01, third pass: a Cairo street and an Alexandria district the
// providers answered with a different place. Both are OpenStreetMap elements
// (W:28582639, W:749734834) and neither is an exact doorstep.
test('the street and the district customers name resolve from the gazetteer', () => {
  const street = findGazetteerMatches('عباس العقاد', '', GAZETTEER)[0];
  assert.equal(street?.name, 'عباس العقاد');
  assert.equal(street?.city, 'القاهرة');
  assert.equal(street?.governorate, 'القاهرة');
  assert.equal(street?.precision, 'approximate');
  assert.ok(Math.abs(street.latitude - 30.061) < 0.01, String(street.latitude));
  assert.equal(findGazetteerMatches('شارع عباس العقاد', 'القاهرة', GAZETTEER)[0]?.name, 'عباس العقاد');

  const district = findGazetteerMatches('باكوس', '', GAZETTEER)[0];
  assert.equal(district?.name, 'باكوس');
  assert.equal(district?.city, 'الإسكندرية');
  assert.equal(district?.precision, 'approximate');
  assert.equal(findGazetteerMatches('بكوس', '', GAZETTEER)[0]?.name, 'باكوس');
  assert.equal(findGazetteerMatches('Bakos', '', GAZETTEER)[0]?.name, 'باكوس');
});

// 2027-01-01, fourth pass: one name, two cities. Each record answers only in
// its own city, and the office city never turns one into the other.
test('النزهة answers with its own city on each side', () => {
  const alexandria = findGazetteerMatches('النزهة', 'الإسكندرية', GAZETTEER);
  assert.equal(alexandria[0]?.city, 'الإسكندرية');
  assert.equal(alexandria[0]?.governorate, 'الإسكندرية');
  assert.equal(alexandria[0]?.precision, 'approximate');
  assert.ok(Math.abs(alexandria[0].latitude - 31.2028) < 0.01, String(alexandria[0].latitude));

  const cairo = findGazetteerMatches('النزهة', 'القاهرة', GAZETTEER);
  assert.equal(cairo[0]?.city, 'القاهرة');
  assert.equal(cairo[0]?.governorate, 'القاهرة');
  assert.ok(Math.abs(cairo[0].latitude - 30.1035) < 0.01, String(cairo[0].latitude));

  // The spelling without the ة reaches the same two places.
  assert.equal(findGazetteerMatches('النزهه', 'القاهرة', GAZETTEER)[0]?.city, 'القاهرة');
  assert.equal(findGazetteerMatches('النزهه', 'الإسكندرية', GAZETTEER)[0]?.city, 'الإسكندرية');
  // And a bare name never silently picks one of the two cities.
  assert.equal(findGazetteerMatches('النزهة', '', GAZETTEER).length, 2);
});

// 2027-01-01, fifth pass: two places the providers answer with something else.
test('the square and the university resolve to their own points', () => {
  const square = findGazetteerMatches('ميدان سعد زغلول', 'الإسكندرية', GAZETTEER)[0];
  assert.equal(square?.name, 'ميدان سعد زغلول');
  assert.equal(square?.city, 'الإسكندرية');
  assert.equal(square?.precision, 'exact');
  assert.ok(Math.abs(square.latitude - 31.201) < 0.01, String(square.latitude));

  const university = findGazetteerMatches('جامعة القاهرة', 'الجيزة', GAZETTEER)[0];
  assert.equal(university?.name, 'جامعة القاهرة');
  assert.equal(university?.city, 'الجيزة');
  assert.equal(university?.precision, 'exact');
  assert.ok(Math.abs(university.latitude - 30.027) < 0.01, String(university.latitude));
  // The spelling without the ة reaches the same campus.
  assert.equal(findGazetteerMatches('جامعه القاهره', '', GAZETTEER)[0]?.name, 'جامعة القاهرة');
  // The bare family name is not the square: it is a street name in more than one city.
  assert.deepEqual(findGazetteerMatches('سعد زغلول', '', GAZETTEER), []);
});

// The airport's official name changed on 2025-09-04 (ICAO HEBA→HEAX). Every old
// spelling still finds it, and the new codes find it too.
test('the renamed airport answers both its names and all four codes', () => {
  const record = GAZETTEER.find((entry) => entry.id === 'W:613881818');
  assert.equal(record?.name, 'مطار الإسكندرية الدولي');
  assert.equal(record?.nameEn, 'Alexandria International Airport');
  assert.ok(record.aliases.includes('مطار برج العرب الدولي'), 'the old name stays an alias');
  for (const typed of ['مطار برج العرب', 'مطار الإسكندرية الدولي', 'مطار الاسكندرية', 'HEAX', 'HEBA', 'ALY', 'HBE', 'Alexandria International Airport']) {
    assert.equal(findGazetteerMatches(typed, '', GAZETTEER)[0]?.name, 'مطار الإسكندرية الدولي', typed);
  }
});

// City Stars and the Cairo Tower are the two Cairo landmarks customers type by
// name. Both come from OpenStreetMap: way 284147372 and way 767933342.
test('the Cairo mall and tower answer the names customers type', () => {
  for (const typed of ['مول سيتي ستارز', 'سيتي ستارز', 'مول سيتى ستارز', 'City Stars', 'City Stars Mall']) {
    assert.equal(findGazetteerMatches(typed, '', GAZETTEER)[0]?.name, 'مول سيتي ستارز', typed);
  }
  for (const typed of ['برج القاهرة', 'برج القاهره', 'Cairo Tower']) {
    assert.equal(findGazetteerMatches(typed, '', GAZETTEER)[0]?.name, 'برج القاهرة', typed);
  }
  assert.equal(GAZETTEER.find((entry) => entry.id === 'W:284147372')?.precision, 'exact');
  assert.equal(GAZETTEER.find((entry) => entry.id === 'W:767933342')?.precision, 'exact');
  assert.equal(GAZETTEER.find((entry) => entry.id === 'W:284147372')?.address, 'شارع عمر بن الخطاب، مدينة نصر، القاهرة');
});

// Every address below was checked against the place's own site or an official
// listing as well as OpenStreetMap on 2027-01-01. The street a place sits on is
// the part a customer checks, so a wrong one is worse than no place at all.
test('the verified addresses match the sources they were read from', () => {
  const byId = new Map(GAZETTEER.map((entry) => [entry.id, entry]));
  const expected = {
    'W:135896473': 'طريق العروبة، النزهة، القاهرة',
    'W:83811548': 'طريق الواحات، أول 6 أكتوبر، الجيزة',
    'W:213182648': '16 شارع سرايا الجزيرة، الزمالك، القاهرة',
    'W:301413602': 'الكيلو 138 طريق الإسكندرية مطروح، سيدي عبد الرحمن، الساحل الشمالي',
    'W:28826260': 'الشاطبي، الإسكندرية',
    'R:17173739': 'حديقة المنتزه، الإسكندرية',
    'N:1179095077': 'ميامي، الإسكندرية',
  };
  for (const [id, address] of Object.entries(expected)) {
    assert.equal(byId.get(id)?.address, address, id);
  }
});

// The restored Alexandria shiyakhas answer their official names, and the name
// customers type stays an alias.
test('the Alexandria shiyakhas answer their official names', () => {
  const pairs = [
    ['زعربانة', 'زعربانة والحمام'],
    ['المفروزة', 'المفروزة شرق'],
    ['دنا', 'دنا الجديدة وعزبة الوسطانية'],
    ['دربالة', 'السيوف قبلي ودربالة'],
    ['العامود', 'العامود'],
    ['المتراس', 'المتراس'],
    ['المحروسة', 'المحروسة'],
    ['حجر النواتية', 'حجر النواتية'],
    ['المرغني', 'المرغني'],
    ['راغب باشا', 'راغب باشا'],
    ['التوفيقية', 'التوفيقية'],
  ];
  for (const [typed, official] of pairs) {
    assert.equal(findGazetteerMatches(typed, 'الإسكندرية', GAZETTEER)[0]?.name, official, typed);
    assert.equal(findGazetteerMatches(official, '', GAZETTEER)[0]?.name, official, official);
  }
  assert.equal(findGazetteerMatches('شاطئ النخيل', 'الإسكندرية', GAZETTEER)[0]?.name, 'شاطئ النخيل');
});

// A numbered district only answers when the customer says which city it is in.
test('a digit standing on its own stays a number while Arabizi digits still convert', () => {
  // «الحي 7 6 أكتوبر» carries two numbers, not two Arabizi letters.
  assert.equal(normalizeForTypoSearch('الحي 7 6 أكتوبر'), 'الحي 7 6 اكتوبر');
  assert.ok(normalizeForTypoSearch('الحي ٧ ٦ أكتوبر').includes('٧ ٦'));
  // A digit inside a word is still an Arabizi letter.
  assert.ok(normalizeForTypoSearch('7elwan').startsWith('ح'));
  assert.ok(normalizeForTypoSearch('3ezba').startsWith('ع'));
  assert.equal(normalizeForTypoSearch('El Ma3adi'), normalizeForTypoSearch('المعادي'));
  // And the two spellings of the seventh district still reach its own record.
  for (const query of ['الحي 7 6 أكتوبر', 'الحي ٧ ٦ أكتوبر']) {
    assert.equal(findGazetteerMatches(query, '', GAZETTEER)[0]?.id, 'N:1160384328', query);
  }
});

test('a numbered district needs its city', () => {
  assert.deepEqual(findGazetteerMatches('الحي الأول', '', GAZETTEER), []);
  assert.equal(findGazetteerMatches('الحي الأول', '6 أكتوبر', GAZETTEER)[0]?.name, 'الحي الأول');
  assert.equal(findGazetteerMatches('الحي الأول 6 أكتوبر', '', GAZETTEER)[0]?.name, 'الحي الأول');
  assert.equal(findGazetteerMatches('الحي السابع', '6 أكتوبر', GAZETTEER)[0]?.name, 'الحي السابع');
  assert.equal(findGazetteerMatches('بيت الوطن', '6 أكتوبر', GAZETTEER)[0]?.name, 'بيت الوطن');
  // A different city, or none, is not this district: the providers answer.
  for (const city of ['', 'القاهرة', 'الإسكندرية']) {
    for (const name of ['الحي الأول', 'الحي السابع', 'الحي الثاني عشر', 'بيت الوطن']) {
      assert.deepEqual(findGazetteerMatches(name, city, GAZETTEER), [], `${name} in "${city}"`);
    }
  }
  assert.deepEqual(findGazetteerMatches('بيت الوطن', '', GAZETTEER), []);
  // The customer may write the number in Arabic-Indic or Latin digits, and may
  // name the city in the same text, in either script.
  assert.equal(findGazetteerMatches('الحي ٧', '6 أكتوبر', GAZETTEER)[0]?.id, 'N:1160384328');
  assert.equal(findGazetteerMatches('الحي 7', '6 أكتوبر', GAZETTEER)[0]?.id, 'N:1160384328');
  assert.equal(findGazetteerMatches('الحي ٧ ٦ أكتوبر', '', GAZETTEER)[0]?.id, 'N:1160384328');
  assert.equal(findGazetteerMatches('الحي 7 6 أكتوبر', '', GAZETTEER)[0]?.id, 'N:1160384328');
  assert.equal(findGazetteerMatches('الحي الثاني عشر 6 أكتوبر', '', GAZETTEER)[0]?.id, 'N:1160384347');
  // The worker resolves the city from the query itself, so a form with no city
  // arrives here as «giza». The customer's own words still name the district's
  // city, and that must be enough, in either digit script.
  for (const [query, want] of [
    ['الحي السابع 6 أكتوبر', 'N:1160384328'],
    ['الحي ٧ ٦ أكتوبر', 'N:1160384328'],
    ['الحي ٢ ٦ أكتوبر', 'N:1160384428'],
    ['الحي ١١ ٦ أكتوبر', 'N:1160384421'],
  ]) {
    assert.equal(findGazetteerMatches(query, 'giza', GAZETTEER)[0]?.id, want, query + ' with the governorate hint');
    assert.equal(findGazetteerMatches(query, '', GAZETTEER)[0]?.id, want, query);
  }
  // The governorate on its own is not the city: it cannot turn a bare numbered
  // name into a district of one of its new cities.
  for (const city of ['giza', 'الجيزة']) {
    assert.deepEqual(findGazetteerMatches('الحي السابع', city, GAZETTEER), [], 'bare name with ' + city);
    assert.deepEqual(findGazetteerMatches('بيت الوطن', city, GAZETTEER), [], 'بيت الوطن with ' + city);
  }
  // Every numbered district answers its own city and nothing else.
  for (let n = 1; n <= 12; n += 1) {
    const name = ['الحي الأول', 'الحي الثاني', 'الحي الثالث', 'الحي الرابع', 'الحي الخامس',
      'الحي السادس', 'الحي السابع', 'الحي الثامن', 'الحي التاسع', 'الحي العاشر',
      'الحي الحادي عشر', 'الحي الثاني عشر'][n - 1];
    assert.equal(findGazetteerMatches(name, '6 أكتوبر', GAZETTEER).length, 1, name);
    assert.deepEqual(findGazetteerMatches(name, 'الجيزة', GAZETTEER), [], `${name} in الجيزة`);
  }
});
