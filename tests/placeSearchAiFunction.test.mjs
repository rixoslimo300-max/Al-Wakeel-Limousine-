import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/places/search.js';

function request(body, origin = 'https://al-wakeel-limousine.pages.dev') {
  return new Request('https://al-wakeel-limousine.pages.dev/api/places/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(body),
  });
}

test('validates method, origin, JSON and query length before geocoder access', async () => {
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response('{}');
  };

  try {
    assert.equal((await onRequest({ request: new Request('https://app.test/api', { method: 'GET' }), env: {} })).status, 405);
    assert.equal((await onRequest({ request: request({ query: 'سموحة' }, 'https://evil.test'), env: {} })).status, 403);
    // A request with no Origin is a script, not the site: it must be refused
    // before any geocoder call.
    const anonymous = new Request('https://al-wakeel-limousine.pages.dev/api/places/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: 'سموحة' }),
    });
    const anonymousResponse = await onRequest({ request: anonymous, env: {} });
    assert.equal(anonymousResponse.status, 403);
    assert.equal((await anonymousResponse.json()).error, 'origin_required');
    assert.equal((await onRequest({
      request: new Request('https://al-wakeel-limousine.pages.dev/api/places/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://al-wakeel-limousine.pages.dev' },
        body: '{',
      }),
      env: {},
    })).status, 400);
    assert.equal((await onRequest({ request: request({ query: 'ab' }), env: {} })).status, 400);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses the internal Service Binding when it is configured', async () => {
  const originalFetch = globalThis.fetch;
  let bindingCalls = 0;
  let bindingRequest;
  globalThis.fetch = async () => {
    throw new Error('Global fetch must not be used when the Service Binding exists');
  };

  try {
    const response = await onRequest({
      request: request({ query: 'سموحة', lang: 'ar', city: 'الإسكندرية' }),
      env: {
        PLACE_SEARCH: {
          async fetch(input) {
            bindingCalls += 1;
            bindingRequest = input;
            return new Response(JSON.stringify({
              features: [{ id: 'N:123', name: 'سموحة' }],
              cacheHit: false,
              providerCalls: 1,
              searchMode: 'standard',
            }), { status: 200 });
          },
        },
      },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(bindingCalls, 1);
    assert.equal(bindingRequest.url, 'https://place-search.internal/places/search');
    assert.equal(bindingRequest.method, 'POST');
    assert.deepEqual(await bindingRequest.json(), { query: 'سموحة', city: 'الإسكندرية', lang: 'ar' });
    assert.equal(payload.features[0].name, 'سموحة');
    assert.equal(payload.interpretation, 'geospatial_autocomplete');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('keeps the HTTP fallback for environments not yet bound', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamBody;
  let upstreamOrigin;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://places.test/search');
    upstreamBody = JSON.parse(init.body);
    upstreamOrigin = init.headers.origin;
    return new Response(JSON.stringify({
      features: [{
        id: 'N:123',
        name: 'سموحة',
        address: 'سموحة، الإسكندرية، مصر',
        city: 'Alexandria',
        country: 'Egypt',
        latitude: 31.21,
        longitude: 29.94,
      }],
      attribution: '© OpenStreetMap contributors · Photon',
      cacheHit: false,
      providerCalls: 1,
      searchMode: 'standard',
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await onRequest({
      request: request({ query: 'سموحة', lang: 'ar', city: 'الإسكندرية' }),
      env: { PLACE_SEARCH_URL: 'https://places.test/search' },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(upstreamBody, { query: 'سموحة', city: 'الإسكندرية', lang: 'ar' });
    // The Worker trusts only its configured origins and cannot identify this
    // Function, so the proxy states the application origin whatever host served
    // the page. Keep this in step with APPLICATION_ORIGIN in the Function.
    assert.equal(upstreamOrigin, 'https://al-wakeel-limousine.pages.dev');
    assert.equal(payload.features[0].name, 'سموحة');
    assert.equal(payload.interpretation, 'geospatial_autocomplete');
    assert.equal(payload.aiEnhanced, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not invoke or inspect an AI binding when the geocoder has no results', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0;
  globalThis.fetch = async (_url, init) => {
    upstreamCalls += 1;
    assert.equal(JSON.parse(init.body).query, 'ورا مول العرب');
    return new Response(JSON.stringify({
      features: [],
      attribution: 'Photon',
      cacheHit: false,
      providerCalls: 3,
      searchMode: 'expanded',
    }), { status: 200 });
  };

  const env = {
    PLACE_SEARCH_URL: 'https://places.test/search',
    get AI() {
      throw new Error('The autocomplete endpoint must never access an AI binding');
    },
  };

  try {
    const response = await onRequest({
      request: request({ query: 'ورا مول العرب' }),
      env,
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(upstreamCalls, 1);
    assert.deepEqual(payload.features, []);
    assert.equal(payload.interpretation, 'geospatial_autocomplete');
    assert.equal(payload.needsClarification, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns a clear upstream failure without attempting AI recovery', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('provider offline'); };
  try {
    const response = await onRequest({
      request: request({ query: 'سموحة شارع فوزي معاذ' }),
      env: { PLACE_SEARCH_URL: 'https://places.test/search' },
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'place_search_unavailable' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
