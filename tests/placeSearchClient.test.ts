import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PERSISTENT_CACHE_DB,
  PLACE_SEARCH_CACHE_VERSION,
  clearPlaceSearchCacheForTests,
  formatPlaceSelectionLabel,
  inferEgyptianCityLabel,
  searchPlaces,
  usablePersistentEntry,
} from '../src/lib/placeSearch.ts';
import { resolvePricingEndpointFromLabels } from '../shared/pricing-locations.js';
import type { PricingRule } from '../src/types.ts';

const pricingRules: PricingRule[] = [
  {
    id: 'alex-borg',
    serviceId: 'airport',
    vehicleCategoryId: 'sedan',
    routeName: 'الإسكندرية ↔ مطار برج العرب الدولي',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    baseRate: 850,
    sedanPrice: 850,
    isActive: true,
    bidirectional: true,
    notes: '',
  },
];

test('resolves Alexandria districts from governorate evidence, including Smouha', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Smouha', state: 'Alexandria Governorate', address: 'Smouha, Alexandria, Egypt' }),
    'الإسكندرية'
  );
});

test('resolves Kafr Abdo Roushdy as Alexandria from Egyptian geocoder evidence', () => {
  assert.equal(
    inferEgyptianCityLabel({
      city: 'Roushdy',
      state: '',
      address: 'كفر عبده رشدي، الإسكندرية، مصر',
      country: 'Egypt',
    }),
    'الإسكندرية'
  );
});

test('resolves Tahrir Square from Cairo geocoder locality evidence', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Cairo', state: 'Cairo Governorate', address: 'Tahrir Square, Cairo, Egypt' }),
    'القاهرة'
  );
});

test('structured Cairo locality wins over a street name containing Alexandria', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Cairo', state: 'Cairo Governorate', address: 'Alexandria Street, Cairo, Egypt' }),
    'القاهرة'
  );
});

test('keeps Borg El Arab distinct from Alexandria city', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Borg El Arab', state: 'Alexandria Governorate', address: 'Borg El Arab, Egypt' }),
    'برج العرب'
  );
});

test('does not invent a city when the geocoder provides no recognized locality', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Unknown District', state: '', address: 'Unknown District, Egypt' }),
    ''
  );
});

test('an exact airport alias with matching locality maps to the configured route endpoint', () => {
  const label = formatPlaceSelectionLabel(
    {
      id: 'airport:1',
      name: 'Borg El Arab International Airport',
      address: 'Borg El Arab, Alexandria Governorate, Egypt',
      city: 'Borg El Arab',
      state: 'Alexandria Governorate',
      country: 'Egypt',
      latitude: 30.93,
      longitude: 29.69,
      category: 'airport',
    },
    pricingRules
  );
  assert.equal(label, 'مطار برج العرب الدولي');
});

test('an airport name without matching locality remains a detailed quote destination', () => {
  const label = formatPlaceSelectionLabel(
    {
      id: 'airport:2',
      name: 'Borg El Arab International Airport',
      address: 'Cairo, Egypt',
      city: 'Cairo',
      state: 'Cairo Governorate',
      country: 'Egypt',
      latitude: 30.0,
      longitude: 31.2,
      category: 'airport',
    },
    pricingRules
  );
  assert.equal(
    label,
    'Borg El Arab International Airport — Cairo, Egypt'
  );
});

test('does not repeat a place name already present at the start of the geocoder address', () => {
  const label = formatPlaceSelectionLabel(
    {
      id: 'club:1',
      name: 'نادي سبورتنج',
      address: 'نادي سبورتنج، شارع بورسعيد، الإسكندرية، مصر',
      city: 'الإسكندرية',
      state: 'الإسكندرية',
      country: 'مصر',
      latitude: 31.22,
      longitude: 29.95,
      category: 'club',
    },
    pricingRules
  );
  assert.equal(label, 'نادي سبورتنج — شارع بورسعيد, الإسكندرية, مصر');
});

test('an unpriced hotel selection keeps its address and cannot match a fixed route', () => {
  const label = formatPlaceSelectionLabel(
    {
      id: 'hotel:1',
      name: 'Four Seasons Hotel Alexandria',
      address: 'San Stefano, Alexandria, Egypt',
      city: 'Alexandria',
      state: 'Alexandria Governorate',
      country: 'Egypt',
      latitude: 31.24,
      longitude: 29.97,
      category: 'hotel',
    },
    pricingRules
  );
  assert.equal(
    label,
    'Four Seasons Hotel Alexandria — San Stefano, Alexandria, Egypt'
  );
});

test('repeated exact queries use the short-lived client cache', async () => {
  clearPlaceSearchCacheForTests();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(
      JSON.stringify({
        features: [],
        attribution: '© OpenStreetMap contributors · Photon',
        cacheHit: false,
        providerCalls: 1,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    await searchPlaces('Four Seasons Alexandria');
    const second = await searchPlaces('Four Seasons Alexandria');
    assert.equal(calls, 1);
    assert.equal(second.cacheHit, true);
    assert.equal(second.providerCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    clearPlaceSearchCacheForTests();
  }
});

test('sends route city context to the worker and partitions cache by context', async () => {
  clearPlaceSearchCacheForTests();
  const originalFetch = globalThis.fetch;
  const requests: Array<{ query: string; city: string }> = [];
  globalThis.fetch = (async (_input, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { query?: string; city?: string };
    requests.push({ query: String(body.query ?? ''), city: String(body.city ?? '') });
    return new Response(JSON.stringify({ features: [], attribution: 'test', providerCalls: 1 }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    await searchPlaces('Cleopatra', { city: 'الإسكندرية' });
    await searchPlaces('Cleopatra', { city: 'القاهرة' });
    await searchPlaces('Cleopatra', { city: 'الإسكندرية' });
    assert.deepEqual(requests, [
      { query: 'Cleopatra', city: 'الإسكندرية' },
      { query: 'Cleopatra', city: 'القاهرة' },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    clearPlaceSearchCacheForTests();
  }
});

test('infers Alexandria for Bab Sharq and Wabour El Meyah from verified Egypt geocoder evidence', () => {
  assert.equal(
    inferEgyptianCityLabel({
      city: 'Bab Sharq And Wabour Al Meyah',
      state: '',
      address: 'Bab Sharq And Wabour Al Meyah, Alexandria, Egypt',
      country: 'Egypt',
    }),
    'الإسكندرية'
  );
});

test('infers Alexandria for Sporting Club when Egypt country evidence is present', () => {
  assert.equal(
    inferEgyptianCityLabel({
      city: 'Sporting Club',
      state: '',
      address: 'Sporting Club, Alexandria, Egypt',
      country: 'Egypt',
    }),
    'الإسكندرية'
  );
});

test('infers Alexandria for curated district aliases when country evidence is Egypt', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Smouha', state: '', address: 'Smouha, Egypt', country: 'Egypt' }),
    'الإسكندرية'
  );
});

test('infers Cairo for Tahrir alias when country evidence is Egypt', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Tahrir Square', state: '', address: 'Tahrir Square, Egypt', country: 'Egypt' }),
    'القاهرة'
  );
});

test('does not infer a city from a district-like name without Egypt evidence', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: 'Smouha', state: '', address: 'Smouha', country: '' }),
    ''
  );
});

test('does not map an entire Matrouh governorate to Alamein without locality evidence', () => {
  assert.equal(
    inferEgyptianCityLabel({ city: '', state: 'Matrouh Governorate', address: 'Matrouh Governorate, Egypt', country: 'Egypt' }),
    ''
  );
});

test('an area record from the verified gazetteer becomes a readable area label, never a route endpoint', () => {
  const district = formatPlaceSelectionLabel(
    {
      id: 'N:11878324669',
      name: 'سموحة',
      address: 'منطقة الإسكندرية',
      city: 'الإسكندرية',
      state: 'الإسكندرية',
      country: 'مصر',
      latitude: 31.215679,
      longitude: 29.9421807,
      category: 'place.neighbourhood',
      precision: 'approximate',
      source: 'gazetteer',
    },
    pricingRules
  );
  assert.equal(district, 'سموحة، الإسكندرية');
  assert.notEqual(district, 'الإسكندرية');
});

test('an exact landmark keeps its own name and detail', () => {
  const library = formatPlaceSelectionLabel(
    {
      id: 'W:28825451',
      name: 'مكتبة الإسكندرية',
      address: 'شارع الأزهر، الشاطبي، الإسكندرية',
      city: 'الإسكندرية',
      state: 'الإسكندرية',
      country: 'مصر',
      latitude: 31.2086605,
      longitude: 29.9089329,
      category: 'amenity.library',
      precision: 'exact',
      source: 'gazetteer',
    },
    pricingRules
  );
  assert.equal(library, 'مكتبة الإسكندرية — شارع الأزهر, الشاطبي, الإسكندرية');
});

test('a terminal keeps its building in the label and still prices as its airport', () => {
  const rules: PricingRule[] = [
    {
      id: 'alex-cairo',
      serviceId: 'airport',
      vehicleCategoryId: 'sedan',
      routeName: 'الإسكندرية ↔ مطار القاهرة الدولي',
      origin: 'الإسكندرية',
      destination: 'مطار القاهرة الدولي',
      baseRate: 1850,
      sedanPrice: 1850,
      isActive: true,
      bidirectional: true,
      notes: '',
    },
  ];
  const label = formatPlaceSelectionLabel(
    {
      id: 'terminal:3',
      name: 'مطار القاهرة الدولي - مبنى 3',
      address: 'مبنى الركاب 3، مطار القاهرة الدولي، القاهرة',
      city: 'القاهرة',
      state: 'القاهرة',
      country: 'مصر',
      latitude: 30.111,
      longitude: 31.397,
      category: 'aeroway.terminal',
      precision: 'exact',
      source: 'gazetteer',
    },
    rules
  );
  // The office reads which terminal the customer lands in...
  assert.equal(label, 'مطار القاهرة الدولي - مبنى 3');
  // ...and the fare is the airport's, not a quote.
  assert.equal(resolvePricingEndpointFromLabels({ label, city: 'القاهرة' }).endpoint, 'مطار القاهرة الدولي');
});

test('the airport itself keeps the plain endpoint label', () => {
  const rules: PricingRule[] = [
    {
      id: 'alex-cairo',
      serviceId: 'airport',
      vehicleCategoryId: 'sedan',
      routeName: 'الإسكندرية ↔ مطار القاهرة الدولي',
      origin: 'الإسكندرية',
      destination: 'مطار القاهرة الدولي',
      baseRate: 1850,
      sedanPrice: 1850,
      isActive: true,
      bidirectional: true,
      notes: '',
    },
  ];
  const label = formatPlaceSelectionLabel(
    {
      id: 'airport:cai',
      name: 'مطار القاهرة الدولي',
      address: 'مطار القاهرة الدولي، مدينة نصر، القاهرة',
      city: 'القاهرة',
      state: 'القاهرة',
      country: 'مصر',
      latitude: 30.114,
      longitude: 31.424,
      category: 'aeroway.aerodrome',
      precision: 'exact',
      source: 'gazetteer',
    },
    rules
  );
  assert.equal(label, 'مطار القاهرة الدولي');
});

// A browser that searched these names before the resolver knew them holds the
// old answer for up to 30 days. The database name carries the resolver version
// so the old answers are dropped instead of served again.
test('the browser place cache is dropped when the resolver learns new places', () => {
  assert.equal(PERSISTENT_CACHE_DB, 'aw-place-search-cache-v4');
});

// The phone keeps an answer for thirty days. When the resolver learns places the
// provider could not answer (the empty answer for «مول مصر»), the stored answer
// must not survive the change: the generation is in the database name and in
// every stored entry.
test('a stored answer from an older browser cache generation is never reused', () => {
  const now = Date.now();
  const result = { features: [], attribution: '© OpenStreetMap contributors' };
  const current = {
    key: 'ar:6 اكتوبر:مول مصر',
    version: PLACE_SEARCH_CACHE_VERSION,
    storedAt: now,
    expiresAt: now + 60_000,
    result,
  };
  assert.equal(usablePersistentEntry(current, now)?.key, 'ar:6 اكتوبر:مول مصر');
  // An entry written before this generation carries no version at all.
  const legacy = { key: current.key, storedAt: now, expiresAt: now + 60_000, result };
  assert.equal(usablePersistentEntry(legacy, now), null);
  // And one written by the previous version is dropped as well.
  assert.equal(usablePersistentEntry({ ...current, version: PLACE_SEARCH_CACHE_VERSION - 1 }, now), null);
  // An expired entry of this generation is still dropped.
  assert.equal(usablePersistentEntry({ ...current, expiresAt: now - 1 }, now), null);
});

test('the browser cache database moved with the answer generation', () => {
  assert.equal(PERSISTENT_CACHE_DB, `aw-place-search-cache-v${PLACE_SEARCH_CACHE_VERSION}`);
  assert.ok(PLACE_SEARCH_CACHE_VERSION > 3, 'the empty provider answers from v3 must not be read');
});
