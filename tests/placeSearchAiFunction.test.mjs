import test from 'node:test';
import assert from 'node:assert/strict';
import { interpretEgyptianPlaceQuery, onRequest } from '../functions/api/places/search.js';

function request(body, origin = 'https://al-wakeel-limousine.pages.dev') {
  return new Request('https://al-wakeel-limousine.pages.dev/api/places/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(body),
  });
}

test('normalizes Egyptian colloquial destination while preserving gate and resort details', async () => {
  const calls = [];
  const ai = {
    async run(model, input) {
      calls.push({ model, input });
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              search_query: 'Marina 5 Gate 5 North Coast Egypt',
              confidence: 0.94,
              needs_clarification: false,
            }),
          },
        }],
      };
    },
  };

  const result = await interpretEgyptianPlaceQuery(ai, 'بوابة 5 مارينا 5 الساحل', '');
  assert.equal(result.query, 'Marina 5 Gate 5 North Coast Egypt');
  assert.equal(result.enhanced, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, '@cf/qwen/qwen3.8-27b');
  assert.equal(calls[0].input.chat_template_kwargs.enable_thinking, false);
  assert.equal(calls[0].input.max_completion_tokens, 220);
});

test('keeps the original query when the model reports ambiguity', async () => {
  const ai = {
    async run() {
      return {
        response: JSON.stringify({
          search_query: 'ورا مول العرب',
          confidence: 0.35,
          needs_clarification: true,
        }),
      };
    },
  };

  const result = await interpretEgyptianPlaceQuery(ai, 'ورا مول العرب');
  assert.equal(result.query, 'ورا مول العرب');
  assert.equal(result.enhanced, false);
  assert.equal(result.reason, 'needs_clarification');
  assert.equal(result.needsClarification, true);
  assert.match(result.clarificationQuestion, /تحدد/);
});

test('falls back to the original query when AI is unavailable or malformed', async () => {
  assert.deepEqual(
    await interpretEgyptianPlaceQuery(undefined, 'سموحة'),
    { query: 'سموحة', enhanced: false, reason: 'ai_unavailable', needsClarification: false, clarificationQuestion: '' }
  );

  const malformed = await interpretEgyptianPlaceQuery(
    { async run() { return { response: 'not json' }; } },
    'سموحة'
  );
  assert.equal(malformed.query, 'سموحة');
  assert.equal(malformed.enhanced, false);
});

test('rejects prompt-like or unsafe model output and never sends model coordinates', async () => {
  const result = await interpretEgyptianPlaceQuery(
    {
      async run() {
        return {
          response: JSON.stringify({
            search_query: '30.1, 31.2 <script>',
            confidence: 0.99,
            needs_clarification: false,
          }),
        };
      },
    },
    'سموحة'
  );
  assert.equal(result.query, 'سموحة');
  assert.equal(result.enhanced, false);
});

test('validates request method, origin, JSON and query length before calling AI', async () => {
  let aiCalls = 0;
  const env = {
    AI: { async run() { aiCalls += 1; return { response: '{}' }; } },
    PLACE_SEARCH_URL: 'https://places.test/search',
  };

  assert.equal((await onRequest({ request: new Request('https://app.test/api', { method: 'GET' }), env })).status, 405);
  assert.equal((await onRequest({ request: request({ query: 'سموحة' }, 'https://evil.test'), env })).status, 403);
  assert.equal((await onRequest({
    request: new Request('https://al-wakeel-limousine.pages.dev/api/places/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    }),
    env,
  })).status, 400);
  assert.equal((await onRequest({ request: request({ query: 'ab' }), env })).status, 400);
  assert.equal(aiCalls, 0);
});

test('returns immediate geocoder matches without waiting for AI', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamBody;
  let aiCalls = 0;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://places.test/search');
    upstreamBody = JSON.parse(init.body);
    return new Response(JSON.stringify({
      features: [{
        id: 'N:123',
        name: 'Marina Gate 5',
        country: 'Egypt',
        latitude: 30.9,
        longitude: 28.9,
      }],
      attribution: '© OpenStreetMap contributors · Photon',
      cacheHit: false,
      providerCalls: 1,
      searchMode: 'standard',
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const response = await onRequest({
      request: request({ query: 'بوابة 5 مارينا 5 الساحل', lang: 'ar' }),
      env: {
        PLACE_SEARCH_URL: 'https://places.test/search',
        AI: { async run() { aiCalls += 1; throw new Error('AI must not run on a successful fast path'); } },
      },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(upstreamBody.query, 'بوابة 5 مارينا 5 الساحل');
    assert.equal(upstreamBody.lang, 'ar');
    assert.equal(aiCalls, 0);
    assert.equal(payload.aiEnhanced, false);
    assert.equal(payload.interpretation, 'fast_geocoder');
    assert.equal(payload.features[0].country, 'Egypt');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses AI normalization only after the direct geocoder returns no candidates', async () => {
  const originalFetch = globalThis.fetch;
  const upstreamQueries = [];
  let aiCalls = 0;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    upstreamQueries.push(body.query);
    const found = body.query === 'Marina 5 Gate 5 North Coast Egypt';
    return new Response(JSON.stringify({
      features: found ? [{
        id: 'N:123', name: 'Marina Gate 5', country: 'Egypt',
        latitude: 30.9, longitude: 28.9,
      }] : [],
      attribution: 'Photon',
      providerCalls: 1,
      cacheHit: false,
    }), { status: 200 });
  };

  try {
    const response = await onRequest({
      request: request({ query: 'بوابة 5 مارينا 5 الساحل', lang: 'ar' }),
      env: {
        PLACE_SEARCH_URL: 'https://places.test/search',
        AI: {
          async run() {
            aiCalls += 1;
            return { response: JSON.stringify({
              search_query: 'Marina 5 Gate 5 North Coast Egypt',
              confidence: 0.94,
              needs_clarification: false,
            }) };
          },
        },
      },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(upstreamQueries, ['بوابة 5 مارينا 5 الساحل', 'Marina 5 Gate 5 North Coast Egypt']);
    assert.equal(aiCalls, 1);
    assert.equal(payload.aiEnhanced, true);
    assert.equal(payload.interpretation, 'ai_recovery');
    assert.equal(payload.features.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('falls back to the original query and still searches when AI throws', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamBody;
  globalThis.fetch = async (_url, init) => {
    upstreamBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ features: [], attribution: 'Photon' }), { status: 200 });
  };

  try {
    const response = await onRequest({
      request: request({ query: 'سموحة شارع فوزي معاذ' }),
      env: { PLACE_SEARCH_URL: 'https://places.test/search', AI: { async run() { throw new Error('AI offline'); } } },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(upstreamBody.query, 'سموحة شارع فوزي معاذ');
    assert.equal(payload.aiEnhanced, false);
    assert.equal(payload.interpretation, 'ai_error');
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('AI ambiguity falls back to geocoder and returns candidates instead of blocking autocomplete', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0;
  let upstreamQuery = '';
  let aiCalls = 0;
  globalThis.fetch = async (_url, init) => {
    upstreamCalls += 1;
    upstreamQuery = JSON.parse(init.body).query;
    return new Response(JSON.stringify({
      features: [{ id: 'N:1', name: 'Mall of Arabia', address: '6th of October, Giza', city: '6th of October', country: 'Egypt', latitude: 29.9, longitude: 30.9 }],
      attribution: 'Photon', providerCalls: 1, cacheHit: false
    }), { status: 200 });
  };
  try {
    const response = await onRequest({
      request: request({ query: 'ورا مول العرب' }),
      env: {
        AI: { async run() { aiCalls += 1; return { response: JSON.stringify({
          search_query: 'ورا مول العرب', confidence: 0.3, needs_clarification: true,
          clarification_question: 'تقصد خلف مول العرب في أي مدينة أو منطقة؟'
        }) }; } },
        PLACE_SEARCH_URL: 'https://places.test/search',
      },
    });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(upstreamCalls, 1);
    assert.equal(upstreamQuery, 'ورا مول العرب');
    assert.equal(payload.features.length, 1);
    assert.equal(payload.needsClarification, false);
    assert.equal(payload.interpretation, 'fast_geocoder');
    assert.equal(aiCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
