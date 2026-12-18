import worker from './workers/place-search/worker.js';

const env = {
  GEOAPIFY_API_KEY: 'test-only-secret',
  SEARCH_COORDINATOR: {
    idFromName: (name) => name,
    get: () => ({
      fetch: async (url, init) => {
        const mod = await import('./workers/place-search/worker.js');
        const storage = {
          getAlarm: async () => 1,
          setAlarm: async () => {},
          get: async () => null,
          put: async () => {},
          delete: async () => {},
          list: async () => new Map(),
        };
        const coordinator = new mod.SearchCoordinator({ storage, blockConcurrencyWhile: (fn) => fn() }, env);
        return coordinator.fetch(new Request('https://coordinator' + new URL(url).pathname, init));
      },
    }),
  },
};

const calls = [];
globalThis.fetch = async (input) => {
  const url = new URL(String(input));
  calls.push(url.searchParams.get('text') + ' | type=' + url.searchParams.get('type'));
  const isLocality = url.searchParams.get('type') === 'locality';
  const feature = isLocality
    ? { properties: { place_id: 's1', name: 'سيدي جابر', city: 'Alexandria', state: 'Alexandria', country: 'Egypt', result_type: 'district', category: 'populated_place' }, geometry: { coordinates: [29.94, 31.21] } }
    : { properties: { place_id: 'v1', name: 'Buffalo Burger - Alex Sidi Gaber', city: 'Alexandria', state: 'Alexandria', country: 'Egypt', result_type: 'amenity', category: 'catering.fast_food' }, geometry: { coordinates: [29.945, 31.215] } };
  return new Response(JSON.stringify({ features: [feature] }), { status: 200, headers: { 'content-type': 'application/json' } });
};

const response = await worker.fetch(new Request('https://place-search.test/places/search', {
  method: 'POST',
  headers: { origin: 'https://al-wakeel-limousine.pages.dev', 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.200' },
  body: JSON.stringify({ query: 'سيدي جابر', lang: 'ar' }),
}), env);

const body = await response.json();
console.log('provider calls:');
for (const call of calls) console.log('  ' + call);
console.log('features:');
for (const feature of body.features || []) console.log(`  ${feature.name} [${feature.category}]`);
