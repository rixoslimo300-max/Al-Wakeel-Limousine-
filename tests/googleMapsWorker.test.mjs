import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleGooglePlacesAutocomplete,
  handleGooglePlaceDetails,
  handleGoogleComputeRoute,
  normalizeGooglePlace,
} from '../workers/place-search/googleMaps.js';
import { SearchCoordinator } from '../workers/place-search/worker.js';

const request = (body, path = '/api') => new Request(`https://worker.test${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
});
const egPlace = (overrides = {}) => ({
  id: 'ChIJ-eg-place',
  displayName: { text: 'سموحة' },
  formattedAddress: 'سموحة، الإسكندرية، مصر',
  location: { latitude: 31.2156, longitude: 29.9553 },
  addressComponents: [
    { longText: 'سموحة', types: ['sublocality'] },
    { longText: 'الإسكندرية', types: ['locality'] },
    { longText: 'مصر', shortText: 'EG', types: ['country'] },
  ],
  types: ['neighborhood'],
  ...overrides,
});

test('Google endpoints fail closed when the server secret is absent', async () => {
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'سموحة', sessionToken: 'session-123' }), {})).status, 503);
  assert.equal((await handleGooglePlaceDetails(request({ placeId: 'place-1' }), {})).status, 503);
  assert.equal((await handleGoogleComputeRoute(request({ originPlaceId: 'a', destinationPlaceId: 'b' }), {})).status, 503);
});

test('autocomplete validates query and session token before calling Google', async () => {
  const env = { GOOGLE_MAPS_API_KEY: 'test-key' };
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'ab', sessionToken: 'session-123' }), env)).status, 400);
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'سموحة' }), env)).status, 400);
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'سموحة', sessionToken: 'x'.repeat(37) }), env)).status, 400);
});

test('place normalization requires Egypt country code and in-country coordinates', () => {
  assert.equal(normalizeGooglePlace(egPlace()).country, 'مصر');
  assert.equal(normalizeGooglePlace(egPlace({ addressComponents: [{ longText: 'ليبيا', shortText: 'LY', types: ['country'] }] })), null);
  assert.equal(normalizeGooglePlace(egPlace({ location: { latitude: 33, longitude: 29 } })), null);
  assert.equal(normalizeGooglePlace({ ...egPlace(), id: '' }), null);
});

test('autocomplete sends Egypt restriction and returns only bounded suggestions', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), options, body: JSON.parse(options.body) };
    return jsonResponse({ suggestions: Array.from({ length: 12 }, (_, i) => ({
      placePrediction: { placeId: `id-${i}`, text: { text: `مكان ${i}` }, types: ['locality'] },
    })) });
  };
  const response = await handleGooglePlacesAutocomplete(
    request({ input: 'سموحة', sessionToken: 'session-123', languageCode: 'ar' }),
    { GOOGLE_MAPS_API_KEY: 'secret' },
  );
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(sent.body.includedRegionCodes[0], 'eg');
  assert.equal(sent.body.sessionToken, 'session-123');
  assert.equal(sent.options.headers['X-Goog-Api-Key'], 'secret');
  assert.equal(payload.suggestions.length, 8);
});

test('place details rejects non-Egypt places even if coordinates appear nearby', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse(egPlace({
    addressComponents: [{ longText: 'ليبيا', shortText: 'LY', types: ['country'] }],
  }));
  const response = await handleGooglePlaceDetails(request({ placeId: 'foreign-id' }), { GOOGLE_MAPS_API_KEY: 'secret' });
  assert.equal(response.status, 422);
});

test('route computation rejects missing, duplicate, or excessive place IDs', async () => {
  const env = { GOOGLE_MAPS_API_KEY: 'test-key' };
  assert.equal((await handleGoogleComputeRoute(request({ origin: 'Alexandria', destination: 'Cairo' }), env)).status, 400);
  assert.equal((await handleGoogleComputeRoute(request({ originPlaceId: 'a', destinationPlaceId: 'a' }), env)).status, 400);
  assert.equal((await handleGoogleComputeRoute(request({
    originPlaceId: 'a', destinationPlaceId: 'b', intermediatePlaceIds: ['1', '2', '3', '4'],
  }), env)).status, 400);
});

test('route response uses road distance and traffic-aware duration', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), body: JSON.parse(options.body), headers: options.headers };
    return jsonResponse({ routes: [{ distanceMeters: 12500, duration: '1200s', legs: [{ distanceMeters: 12500, duration: '1200s' }] }] });
  };
  const response = await handleGoogleComputeRoute(request({
    originPlaceId: 'origin', destinationPlaceId: 'destination', intermediatePlaceIds: ['stop-1'],
  }), { GOOGLE_MAPS_API_KEY: 'secret' });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.distanceKm, 12.5);
  assert.equal(payload.trafficAware, true);
  assert.equal(sent.body.routingPreference, 'TRAFFIC_AWARE');
  assert.equal(sent.body.intermediates[0].placeId, 'stop-1');
});

test('provider HTTP errors are mapped without leaking API key details', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse({ error: 'key secret leaked' }, 403);
  const response = await handleGooglePlacesAutocomplete(
    request({ input: 'سموحة', sessionToken: 'session-123' }),
    { GOOGLE_MAPS_API_KEY: 'secret' },
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'google_api_not_enabled_or_key_restricted' });
});

test('Durable Object rate-limit endpoint applies the stricter route quota', async () => {
  const values = new Map();
  const storage = {
    getAlarm: async () => 1,
    transaction: async (callback) => callback({
      get: async (key) => values.get(key),
      put: async (key, value) => values.set(key, value),
      delete: async (key) => values.delete(key),
    }),
  };
  const coordinator = new SearchCoordinator({ storage, blockConcurrencyWhile: (fn) => fn() });
  const routeRequest = () => new Request('https://coordinator/rate-limit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ rateKey: 'ip-route', scope: 'route' }),
  });
  for (let i = 0; i < 20; i++) assert.equal((await coordinator.fetch(routeRequest())).status, 200);
  assert.equal((await coordinator.fetch(routeRequest())).status, 429);
});

test('Durable Object only authorizes recently verified Egyptian Place IDs for routes', async () => {
  const values = new Map();
  const storage = {
    getAlarm: async () => 1,
    get: async (key) => values.get(key),
    put: async (key, value) => values.set(key, value),
    delete: async (keys) => { for (const key of Array.isArray(keys) ? keys : [keys]) values.delete(key); },
    transaction: async (callback) => callback({
      get: async (key) => values.get(key),
      put: async (key, value) => values.set(key, value),
      delete: async (key) => values.delete(key),
    }),
  };
  const coordinator = new SearchCoordinator({ storage, blockConcurrencyWhile: (fn) => fn() });
  const post = (path, body) => coordinator.fetch(new Request(`https://coordinator${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
  const invalid = await post('/verify-place', {
    placeId: 'foreign', latitude: 31.2, longitude: 29.9, countryCode: 'LY',
  });
  assert.equal(invalid.status, 400);
  const verified = await post('/verify-place', {
    placeId: 'egypt-place', latitude: 31.2, longitude: 29.9, countryCode: 'EG',
  });
  assert.equal(verified.status, 200);
  assert.equal((await post('/check-verified-place', { placeIds: ['egypt-place', 'not-verified'] })).status, 200);
  const checked = await post('/check-verified-place', { placeIds: ['egypt-place', 'not-verified'] });
  assert.deepEqual((await checked.json()).places, [true, false]);
});

test('Place Details returns normalized Egyptian data with the Essentials-only field mask', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), fieldMask: options.headers['X-Goog-FieldMask'] };
    return jsonResponse(egPlace());
  };
  const response = await handleGooglePlaceDetails(
    request({ placeId: 'ChIJ-eg-place', sessionToken: 'session-123' }),
    { GOOGLE_MAPS_API_KEY: 'secret' },
  );
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.feature.placeId, 'ChIJ-eg-place');
  assert.equal(payload.feature.city, 'الإسكندرية');
  assert.equal(payload.feature.isAirport, false);
  assert.match(sent.url, /sessionToken=session-123/);
  assert.doesNotMatch(sent.fieldMask, /displayName/);
});
