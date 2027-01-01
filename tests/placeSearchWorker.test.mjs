import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { PLACE_CACHE_VERSION, SearchCoordinator } from '../workers/place-search/worker.js';

function createStorage() {
  const values = new Map();
  let transactionTail = Promise.resolve();
  let alarm = null;
  return {
    async get(key) { return values.get(key); },
    async put(key, value) { values.set(key, structuredClone(value)); },
    async delete(keyOrKeys) {
      for (const key of Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]) values.delete(key);
    },
    async getAlarm() { return alarm; },
    async setAlarm(value) { alarm = value; },
    async list({ prefix = '', limit = 1000 } = {}) {
      return new Map([...values.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(0, limit));
    },
    transaction(callback) {
      const run = transactionTail.then(() => callback({
        get: async (key) => values.get(key),
        put: async (key, value) => values.set(key, structuredClone(value)),
        delete: async (keyOrKeys) => {
          for (const key of Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]) values.delete(key);
        },
      }));
      transactionTail = run.catch(() => {});
      return run;
    },
  };
}

function createEnvironment() {
  const objects = new Map();

  const env = {
    SEARCH_COORDINATOR: {
      idFromName(name) { return name; },
      get(id) {
        if (!objects.has(id)) {
          const storage = createStorage();
          const coordinator = new SearchCoordinator({
            storage,
            blockConcurrencyWhile: (callback) => callback(),
          }, env);
          objects.set(id, coordinator);
        }
        const coordinator = objects.get(id);
        return {
          fetch: (input, init) => coordinator.fetch(input instanceof Request ? input : new Request(input, init)),
        };
      },
    },
  };

  return env;
}

function makeRequest(ip, query = 'Four Seasons Alexandria') {
  return new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://al-wakeel-limousine.pages.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': ip,
    },
    body: JSON.stringify({ query, lang: 'en' }),
  });
}

test('100 simultaneous users share exactly one provider request for the same destination', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;

  globalThis.fetch = async () => {
    providerCalls += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return new Response(JSON.stringify({
      features: [{
        properties: {
          osm_type: 'R',
          osm_id: 123,
          name: 'Four Seasons Hotel',
          city: 'Alexandria',
          country: 'Egypt',
        },
        geometry: { coordinates: [29.9, 31.2] },
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  // An address, not a place the local gazetteer answers: this test is about
  // one shared provider request, so the query must actually reach the provider.
  const providerQuery = '12 Corniche Road Alexandria';
  try {
    const responses = await Promise.all(
      Array.from({ length: 100 }, (_, index) => worker.fetch(
        makeRequest(`192.0.2.${index + 1}`, providerQuery),
        env,
      )),
    );

    assert.equal(responses.every((response) => response.status === 200), true);
    assert.equal(providerCalls, 1);

    const cachedResponse = await worker.fetch(makeRequest('198.51.100.1', providerQuery), env);
    const cachedBody = await cachedResponse.json();
    assert.equal(cachedBody.cacheHit, true);
    assert.equal(cachedBody.providerCalls, 0);
    assert.equal(providerCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects origins outside the approved application domains', async () => {
  const env = createEnvironment();
  const request = new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://untrusted.example',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query: 'Four Seasons' }),
  });

  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
});

test('rejects a request that presents no origin at all', async () => {
  const env = createEnvironment();
  const request = new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: 'Four Seasons' }),
  });

  const response = await worker.fetch(request, env);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('enforces per-IP rate limits without affecting other users', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [] }), { status: 200 });

  try {
    const responses = await Promise.all(
      Array.from({ length: 151 }, (_, index) => worker.fetch(makeRequest('203.0.113.77', `unique destination ${index}`), env)),
    );
    assert.equal(responses.filter((response) => response.status === 429).length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('scheduled cleanup removes expired cache records and preserves active records', async () => {
  const storage = createStorage();
  const coordinator = new SearchCoordinator({
    storage,
    blockConcurrencyWhile: (callback) => callback(),
  });

  const now = Date.now();
  const expiredAt = now - 1000;
  const activeAt = now + 60_000;
  const expiredIndex = `place-expiry:${String(expiredAt).padStart(13, '0')}:expired`;
  const activeIndex = `place-expiry:${String(activeAt).padStart(13, '0')}:active`;

  await storage.put('place-result:expired', { expiresAt: expiredAt });
  await storage.put(expiredIndex, 'place-result:expired');
  await storage.put('place-result:active', { expiresAt: activeAt });
  await storage.put(activeIndex, 'place-result:active');

  await coordinator.alarm();

  assert.equal(await storage.get('place-result:expired'), undefined);
  assert.equal(await storage.get(expiredIndex), undefined);
  assert.ok(await storage.get('place-result:active'));
  assert.ok(await storage.get(activeIndex));
});

test('uses one fast primary geocoder request when the Egyptian district is found', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  const queries = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    queries.push(url.searchParams.get('q'));
    const isMandara = url.searchParams.get('q')?.includes('المندرة') || url.searchParams.get('q')?.includes('mandara');
    return new Response(JSON.stringify({
      features: isMandara ? [{
        properties: { osm_type: 'N', osm_id: 7001, name: 'Mandara', city: 'Alexandria', state: 'Alexandria Governorate', country: 'Egypt' },
        geometry: { coordinates: [29.94, 31.21] },
      }] : [],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.88', 'المندرة'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.features.length, 1);
    assert.equal(queries.length, 1);
    assert.equal(body.providerCalls, 1);
    assert.equal(body.searchMode, 'standard');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects the retired alternate production origin', async () => {
  const env = createEnvironment();
  const request = new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://wakeel-limousine.pages.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': '198.51.100.45',
    },
    body: JSON.stringify({ query: 'Mandara', lang: 'en' }),
  });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [] }), { status: 200 });
  try {
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses the selected route city as geocoder context without dropping the typed place', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  const queries = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    queries.push(url.searchParams.get('q') || url.searchParams.get('text') || '');
    return new Response(JSON.stringify({ features: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const request = new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://al-wakeel-limousine.pages.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': '192.0.2.91',
    },
    body: JSON.stringify({ query: 'Cleopatra', city: 'الإسكندرية', lang: 'ar' }),
  });
  try {
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 200);
    assert.equal(queries.length, 1);
    assert.match(queries[0], /Cleopatra/i);
    assert.match(queries[0], /Alexandria/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('respects an explicitly typed city over counterpart route context', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  const queries = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    queries.push(url.searchParams.get('q') || url.searchParams.get('text') || '');
    return new Response(JSON.stringify({ features: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const request = new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://al-wakeel-limousine.pages.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': '192.0.2.92',
    },
    body: JSON.stringify({ query: 'Cleopatra Suez', city: 'الإسكندرية', lang: 'en' }),
  });
  try {
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 200);
    assert.ok(queries.length >= 1);
    assert.ok(queries.every((query) => /Suez|السويس/i.test(query)));
    assert.ok(queries.every((query) => !/Alexandria|الإسكندرية/i.test(query)));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses Geoapify Egypt autocomplete when the secret is configured and normalizes its results', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    return new Response(JSON.stringify({
      features: [{
        properties: {
          place_id: 'geo-place-123',
          name: 'Mandara',
          city: 'Alexandria',
          state: 'Alexandria Governorate',
          country: 'Egypt',
          street: 'Fawzy Moaz Street',
          result_type: 'street',
        },
        geometry: { coordinates: [29.94, 31.21] },
      }],
    }), { status: 200, headers: { 'content-type': 'application/geo+json' } });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.90', 'المندرة'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.features.length, 1);
    assert.equal(body.features[0].name, 'Mandara');
    assert.equal(body.features[0].city, 'Alexandria');
    // A bare single place name may add the administrative pass; the primary request is what this test covers.
    assert.ok(requests.length >= 1);
    assert.equal(requests[0].hostname, 'api.geoapify.com');
    assert.equal(requests[0].searchParams.get('filter'), 'countrycode:eg');
    assert.equal(requests[0].searchParams.get('apiKey'), 'test-only-secret');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('records provider-level failures when Geoapify fails and Photon succeeds without logging query or IP', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const originalLog = console.log;
  const logs = [];
  const requests = [];
  console.log = (line) => logs.push(String(line));
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url.hostname);
    if (url.hostname === 'api.geoapify.com') return new Response('unavailable', { status: 503 });
    return new Response(JSON.stringify({
      features: [{
        properties: {
          osm_type: 'N',
          osm_id: 7002,
          name: 'Mandara',
          city: 'Alexandria',
          country: 'Egypt',
        },
        geometry: { coordinates: [29.94, 31.21] },
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.91', 'المندرة'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.features.length, 1);
    assert.deepEqual(requests.slice(0, 2), ['api.geoapify.com', 'photon.komoot.io']);
    assert.equal(logs.length, 1);
    const metric = JSON.parse(logs[0]);
    assert.equal(metric.event, 'place_search_metric');
    assert.equal(metric.outcome, 'success');
    assert.ok(metric.providerCalls >= 2);
    assert.ok(metric.providerMetrics.geoapify >= 1);
    assert.ok(metric.providerMetrics.photon >= 1);
    assert.ok(metric.providerMetrics.failed >= 1);
    assert.ok(metric.providerMetrics.variantsAttempted >= 1);
    assert.equal(metric.providerMetrics.variantsAvailable >= 1, true);
    assert.equal(logs[0].includes('المندرة'), false);
    assert.equal(logs[0].includes('192.0.2.91'), false);
  } finally {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
  }
});


test('counts Photon network exceptions as failed provider calls and reports total provider failure', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const originalLog = console.log;
  const logs = [];
  const requests = [];
  console.log = (line) => logs.push(String(line));
  globalThis.fetch = async (input) => {
    requests.push(new URL(String(input)).hostname);
    throw new Error('simulated network timeout');
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.92', 'المندرة'), env);
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(body.error, 'place_provider_unavailable');
    assert.ok(requests.length >= 2);
    assert.equal(logs.length, 1);
    const metric = JSON.parse(logs[0]);
    assert.equal(metric.event, 'place_search_metric');
    assert.equal(metric.outcome, 'provider_failure');
    assert.equal(metric.providerCalls, metric.providerMetrics.geoapify + metric.providerMetrics.photon);
    assert.equal(metric.failedCalls, metric.providerCalls);
    assert.equal(metric.providerMetrics.failed, metric.providerCalls);
    assert.equal(metric.providerMetrics.variantsAttempted, requests.length / 2);
    assert.equal(logs[0].includes('المندرة'), false);
    assert.equal(logs[0].includes('192.0.2.92'), false);
  } finally {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
  }
});

test('asks the provider for its administrative pass when a bare place name returns only venues', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    calls.push(url);
    const isLocalityPass = url.searchParams.get('type') === 'locality';
    const feature = isLocalityPass
      ? {
        properties: {
          place_id: 'district-1', name: 'Mandara City', city: 'Alexandria',
          state: 'Alexandria Governorate', country: 'Egypt',
          result_type: 'district', category: 'place.neighbourhood',
        },
        geometry: { coordinates: [29.94, 31.21] },
      }
      : {
        properties: {
          place_id: 'venue-1', name: 'field hockey mandara', city: 'Alexandria',
          state: 'Alexandria Governorate', country: 'Egypt',
          result_type: 'amenity', category: 'amenity.pitch',
        },
        geometry: { coordinates: [29.945, 31.215] },
      };
    return new Response(JSON.stringify({ features: [feature] }), {
      status: 200,
      headers: { 'content-type': 'application/geo+json' },
    });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.111', 'المندرة'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.ok(calls.length >= 2, 'a bare place name with no place record costs an administrative pass');
    assert.ok(calls.slice(1).every((url) => url.searchParams.get('type') === 'locality'), 'every extra pass asks for administrative areas');
    assert.equal(body.features[0].name, 'Mandara City');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
test('a two-word neighbourhood costs at most two administrative requests', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    calls.push(url);
    const isLocalityPass = url.searchParams.get('type') === 'locality';
    const feature = isLocalityPass
      ? {
        properties: {
          place_id: 'suburb-1', name: 'سيدي بشر', city: 'Alexandria',
          state: 'Alexandria Governorate', country: 'Egypt',
          result_type: 'district', category: 'populated_place',
        },
        geometry: { coordinates: [29.94, 31.21] },
      }
      : {
        properties: {
          place_id: 'venue-1', name: 'Buffalo Burger - Alex Sidi Gaber', city: 'Alexandria',
          state: 'Alexandria Governorate', country: 'Egypt',
          result_type: 'amenity', category: 'catering.fast_food',
        },
        geometry: { coordinates: [29.945, 31.215] },
      };
    return new Response(JSON.stringify({ features: [feature] }), {
      status: 200,
      headers: { 'content-type': 'application/geo+json' },
    });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.112', 'سيدي بشر'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    const localityCalls = calls.filter((url) => url.searchParams.get('type') === 'locality');
    assert.ok(localityCalls.length >= 1, 'the administrative pass runs for a two-word neighbourhood');
    assert.ok(localityCalls.length <= 2, 'and never costs more than two requests');
    assert.equal(body.features[0].name, 'سيدي بشر');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a bare district name is answered from the verified gazetteer without a provider call', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => { providerCalls += 1; return new Response('{}', { status: 500 }); };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.201', 'سموحة'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(providerCalls, 0, 'no provider request is spent on a known district');
    assert.equal(body.searchMode, 'gazetteer');
    assert.equal(body.features[0].name, 'سموحة');
    assert.equal(body.features[0].city, 'الإسكندرية');
    assert.equal(body.features[0].precision, 'approximate');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a listed Alexandria neighbourhood is answered from the verified gazetteer, not the providers', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response('{}', { status: 500 });
  };

  try {
    // «أبيس» returned nothing at all from the providers; the directory lists it.
    const empty = await worker.fetch(makeCityRequest('203.0.113.21', 'أبيس', 'الإسكندرية'), env);
    const emptyBody = await empty.json();
    assert.equal(empty.status, 200);
    assert.equal(emptyBody.searchMode, 'gazetteer');
    assert.equal(emptyBody.features[0].name, 'أبيس');
    assert.equal(emptyBody.features[0].city, 'الإسكندرية');
    assert.equal(emptyBody.features[0].precision, 'approximate');

    // «سيدي بشر بحري» returned nothing; its neighbour «سيدي بشر» keeps its own path.
    const district = await (await worker.fetch(makeCityRequest('203.0.113.22', 'سيدي بشر بحري', 'الإسكندرية'), env)).json();
    assert.equal(district.searchMode, 'gazetteer');
    assert.equal(district.features[0].name, 'سيدي بشر بحري');
    assert.ok(Math.abs(district.features[0].latitude - 31.264) < 0.02, String(district.features[0].latitude));
    assert.equal(providerCalls, 0, 'a listed neighbourhood must not cost a provider call');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('an address with a house number still goes to the providers, not the gazetteer', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ features: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.202', '27 شارع سوريا، المهندسين، القاهرة'), env);
    assert.equal(response.status, 200);
    assert.ok(providerCalls > 0, 'the provider is asked for a real address');
    const body = await response.json();
    assert.notEqual(body.searchMode, 'gazetteer');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a failed long address is retried without the house number before giving up', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  const texts = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    const text = url.searchParams.get('text') || url.searchParams.get('q') || '';
    texts.push(text);
    if (/[0-9]/.test(text)) throw new Error('provider rejected the house number');
    return new Response(JSON.stringify({
      features: [{
        properties: {
          place_id: 'street-1', name: 'شارع سوريا', street: 'شارع سوريا', city: 'الجيزة',
          state: 'الجيزة', country: 'Egypt', category: 'highway.residential',
        },
        geometry: { coordinates: [31.2, 30.05] },
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await worker.fetch(makeRequest('192.0.2.203', '27 شارع سوريا، المهندسين، القاهرة'), env);
    const body = await response.json();
    assert.equal(response.status, 200, 'the customer gets suggestions instead of "search unavailable"');
    assert.ok(body.features.length > 0);
    assert.ok(texts.some((text) => !/[0-9]/.test(text)), 'one attempt ran without the house number');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('an explicitly named city is never overridden by a venue in another city', async () => {
  const env = createEnvironment();
  env.GEOAPIFY_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    features: [{
      properties: {
        place_id: 'alex-venue-1', name: 'Buffalo Burger - Alex Sidi Gaber', city: 'Alexandria',
        state: 'Alexandria Governorate', country: 'Egypt', category: 'catering.fast_food',
      },
      geometry: { coordinates: [29.94, 31.21] },
    }],
  }), { status: 200, headers: { 'content-type': 'application/json' } });

  try {
    const request = new Request('https://place-search.test/places/search', {
      method: 'POST',
      headers: {
        origin: 'https://al-wakeel-limousine.pages.dev',
        'content-type': 'application/json',
        'cf-connecting-ip': '192.0.2.204',
      },
      body: JSON.stringify({ query: 'برجر سيدي جابر', city: 'القاهرة', lang: 'ar' }),
    });
    const response = await worker.fetch(request, env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.features.length, 0, 'an Alexandria venue must not answer a Cairo search');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('the published custom domain is accepted as an application origin', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
  try {
    const origins = ['https://alwakeel-limousine.com', 'https://www.alwakeel-limousine.com'];
    for (const [index, origin] of origins.entries()) {
      const request = new Request('https://place-search.test/places/search', {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'application/json',
          'cf-connecting-ip': '192.0.2.' + (130 + index),
        },
        body: JSON.stringify({ query: 'سموحة', city: 'الإسكندرية', lang: 'ar' }),
      });
      const response = await worker.fetch(request, env);
      assert.equal(response.status, 200, origin + ' must be accepted');
      assert.equal(response.headers.get('access-control-allow-origin'), origin);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('the Google provider proxy paths are closed while nothing calls them', async () => {
  // src/lib/placeSearch.ts posts to /places/search only; these three proxy the
  // paid Google APIs with the Worker's provider key.
  for (const path of ['/places/autocomplete', '/places/details', '/routes/compute']) {
    const response = await worker.fetch(new Request(`https://place.example${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Origin: 'https://al-wakeel-limousine.pages.dev' },
      body: JSON.stringify({ input: 'cairo' }),
    }), {});
    assert.equal(response.status, 410, `${path} must be gone, not proxied`);
    assert.equal((await response.json()).error, 'gone');
  }
  const health = await worker.fetch(new Request('https://place.example/health', { headers: { Origin: 'https://al-wakeel-limousine.pages.dev' } }), {});
  assert.equal(health.status, 200, 'health checks must keep working');
});

function makeCityRequest(ip, query, city) {
  return new Request('https://place-search.test/places/search', {
    method: 'POST',
    headers: {
      origin: 'https://al-wakeel-limousine.pages.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': ip,
    },
    body: JSON.stringify({ query, city, lang: 'ar' }),
  });
}

test('the airport is answered from the verified gazetteer with the aerodrome point', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ features: [] }), { status: 200 });
  };
  try {
    const response = await worker.fetch(makeRequest('203.0.113.7', 'مطار برج العرب'), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.searchMode, 'gazetteer');
    assert.equal(providerCalls, 0, 'the airport must not cost a provider call');
    assert.equal(body.features[0].name, 'مطار برج العرب الدولي');
    assert.equal(body.features[0].precision, 'exact');
    assert.ok(Math.abs(body.features[0].latitude - 30.914) < 0.02, String(body.features[0].latitude));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a hotel name resolves to its own city branch, not to another city', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ features: [] }), { status: 200 });
  };
  try {
    const alexandria = await (await worker.fetch(
      makeCityRequest('203.0.113.8', 'فورسيزونز', 'الإسكندرية'),
      env,
    )).json();
    assert.equal(alexandria.searchMode, 'gazetteer');
    assert.equal(alexandria.features[0].name, 'فورسيزونز سان ستيفانو');
    assert.equal(alexandria.features[0].city, 'الإسكندرية');
    assert.equal(providerCalls, 0);

    const cairo = await (await worker.fetch(
      makeCityRequest('203.0.113.9', 'فورسيزونز', 'القاهرة'),
      env,
    )).json();
    assert.equal(cairo.features[0].name, 'فورسيزونز نايل بلازا');
    assert.equal(cairo.features[0].city, 'القاهرة');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// 2027-01-01, second pass: the provider answers these four names with no
// feature at all, so before this change the form showed nothing for them.
test('the malls and the compound the providers answer with nothing come from the gazetteer', async () => {
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls += 1;
    return new Response(JSON.stringify({ features: [] }), { status: 200 });
  };
  try {
    const cases = [
      ['مول مصر', '6 أكتوبر', 'مول مصر', 'الجيزة'],
      ['مول العرب', '6 أكتوبر', 'مول العرب', 'الجيزة'],
      ['سان ستيفانو جراند بلازا', 'الإسكندرية', 'مول سان ستيفانو', 'الإسكندرية'],
      ['هاسيندا باي', 'الساحل الشمالي', 'هاسيندا باي', 'مطروح'],
    ];
    let ip = 40;
    for (const [query, city, name, state] of cases) {
      const response = await worker.fetch(makeCityRequest(`203.0.113.${ip}`, query, city), env);
      ip += 1;
      const body = await response.json();
      assert.equal(response.status, 200, query);
      assert.equal(body.searchMode, 'gazetteer', query);
      assert.equal(body.providerCalls, 0, `${query} must not cost a provider call`);
      assert.equal(body.features[0]?.name, name, query);
      assert.equal(body.features[0]?.state, state, query);
      assert.equal(body.features[0]?.precision, 'exact', query);
      assert.ok(Number.isFinite(body.features[0]?.latitude), query);
    }
    assert.equal(providerCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('an answer stored by the resolver before these places is not served again', async () => {
  // The Durable Object keys every stored answer by this generation, so moving it
  // is what stops a thirty-day-old empty answer from winning over the new record.
  assert.equal(PLACE_CACHE_VERSION, 'place-ranking-v13');
  const env = createEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ features: [] }), { status: 200 });
  try {
    const response = await worker.fetch(makeCityRequest('203.0.113.60', 'مول مصر', '6 أكتوبر'), env);
    const body = await response.json();
    assert.equal(body.cacheHit, false, 'nothing was stored under the new generation yet');
    assert.equal(body.searchMode, 'gazetteer');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
