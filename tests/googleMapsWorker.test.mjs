import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGooglePlacesAutocomplete, handleGooglePlaceDetails, handleGoogleComputeRoute } from '../workers/place-search/googleMaps.js';

const request = (body) => new Request('https://worker.test/api', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

test('Google Places endpoints fail closed when the server secret is absent', async () => {
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'Smouha', sessionToken: 'session-123' }), {})).status, 503);
  assert.equal((await handleGooglePlaceDetails(request({ placeId: 'place-1' }), {})).status, 503);
  assert.equal((await handleGoogleComputeRoute(request({ originPlaceId: 'a', destinationPlaceId: 'b' }), {})).status, 503);
});

test('autocomplete rejects short queries and missing session tokens', async () => {
  const env = { GOOGLE_MAPS_API_KEY: 'test-key' };
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'ab', sessionToken: 'session-123' }), env)).status, 400);
  assert.equal((await handleGooglePlacesAutocomplete(request({ input: 'Smouha' }), env)).status, 400);
});

test('route computation requires verified place IDs', async () => {
  const env = { GOOGLE_MAPS_API_KEY: 'test-key' };
  assert.equal((await handleGoogleComputeRoute(request({ origin: 'Alexandria', destination: 'Cairo' }), env)).status, 400);
});

test('place details rejects malformed requests', async () => {
  const env = { GOOGLE_MAPS_API_KEY: 'test-key' };
  assert.equal((await handleGooglePlaceDetails(request({}), env)).status, 400);
});
