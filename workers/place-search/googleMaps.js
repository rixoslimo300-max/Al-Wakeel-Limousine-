const GOOGLE_API_BASE = 'https://places.googleapis.com/v1';
const GOOGLE_ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const EGYPT_BOUNDS = { minLat: 21.5, maxLat: 31.9, minLng: 24.5, maxLng: 37.5 };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function cleanText(value, max = 300) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function isEgyptCoordinate(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= EGYPT_BOUNDS.minLat && lat <= EGYPT_BOUNDS.maxLat &&
    lng >= EGYPT_BOUNDS.minLng && lng <= EGYPT_BOUNDS.maxLng;
}

export function normalizeGooglePlace(place) {
  const components = Array.isArray(place?.addressComponents) ? place.addressComponents : [];
  const component = (...types) => components.find((item) => types.some((type) => item.types?.includes(type)));
  const city = component('locality', 'postal_town', 'administrative_area_level_2', 'administrative_area_level_3');
  const state = component('administrative_area_level_1');
  const country = component('country');
  const lat = Number(place?.location?.latitude);
  const lng = Number(place?.location?.longitude);
  // A coarse bounding box alone is insufficient: require Google's explicit EG country component.
  if (!place?.id || country?.shortText !== 'EG' || !isEgyptCoordinate(lat, lng)) return null;
  return {
    id: place.id,
    placeId: place.id,
    name: cleanText(city?.longText || place.formattedAddress, 180) || 'مكان محدد',
    address: cleanText(place.formattedAddress, 300),
    city: cleanText(city?.longText, 100),
    state: cleanText(state?.longText, 100),
    country: 'مصر',
    latitude: lat,
    longitude: lng,
    category: Array.isArray(place.types) ? cleanText(place.types[0], 80) : '',
    types: Array.isArray(place.types) ? place.types.slice(0, 12).map((type) => cleanText(type, 80)) : [],
    isAirport: Array.isArray(place.types) && place.types.some((type) =>
      ['airport', 'international_airport', 'airstrip', 'heliport'].includes(type)
    ),
    provider: 'Google Places',
  };
}

async function googleFetch(url, options, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function apiError(status) {
  if (status === 429) return json({ error: 'google_quota_exceeded' }, 429);
  if (status === 400) return json({ error: 'google_invalid_request' }, 400);
  if (status === 403) return json({ error: 'google_api_not_enabled_or_key_restricted' }, 503);
  return json({ error: 'google_provider_unavailable' }, 503);
}

async function readBody(request) {
  try { return await request.json(); } catch { return null; }
}

export async function handleGooglePlacesAutocomplete(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_places_not_configured' }, 503);
  const body = await readBody(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  const input = cleanText(body.input, 160);
  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
  const languageCode = body.languageCode === 'en' ? 'en' : 'ar';
  if (input.length < 3 || !/^[A-Za-z0-9_-]{1,36}$/.test(sessionToken)) return json({ error: 'invalid_autocomplete_payload' }, 400);

  const response = await googleFetch(`${GOOGLE_API_BASE}/places:autocomplete`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY },
    body: JSON.stringify({
      input,
      includedRegionCodes: ['eg'],
      languageCode,
      sessionToken,
    }),
  });
  if (!response.ok) return apiError(response.status);
  const data = await response.json();
  const suggestions = (Array.isArray(data.suggestions) ? data.suggestions : []).flatMap((item) => {
    const prediction = item?.placePrediction;
    if (!prediction?.placeId) return [];
    return [{
      placeId: prediction.placeId,
      text: cleanText(prediction.text?.text, 300),
      primaryText: cleanText(prediction.structuredFormat?.mainText?.text || prediction.text?.text, 180),
      secondaryText: cleanText(prediction.structuredFormat?.secondaryText?.text, 180),
      types: Array.isArray(prediction.types) ? prediction.types.slice(0, 12) : [],
    }];
  }).slice(0, 8);
  return json({ suggestions, provider: 'Google Places' });
}

export async function handleGooglePlaceDetails(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_places_not_configured' }, 503);
  const body = await readBody(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  const placeId = cleanText(body.placeId, 256);
  const sessionToken = cleanText(body.sessionToken, 36);
  if (!placeId || (sessionToken && !/^[A-Za-z0-9_-]{1,36}$/.test(sessionToken))) return json({ error: 'invalid_place_id_or_session_token' }, 400);

  const url = new URL(`${GOOGLE_API_BASE}/places/${encodeURIComponent(placeId)}`);
  if (sessionToken) url.searchParams.set('sessionToken', sessionToken);
  url.searchParams.set('languageCode', 'ar');
  url.searchParams.set('regionCode', 'EG');
  const response = await googleFetch(url.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask': 'id,formattedAddress,location,addressComponents,types',
    },
  });
  if (!response.ok) return apiError(response.status);
  const feature = normalizeGooglePlace(await response.json());
  if (!feature) return json({ error: 'place_outside_egypt_or_unresolved' }, 422);
  return json({ feature, provider: 'Google Places' });
}

export async function handleGoogleComputeRoute(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_routes_not_configured' }, 503);
  const body = await readBody(request);
  if (!body) return json({ error: 'invalid_json' }, 400);
  const originPlaceId = cleanText(body.originPlaceId, 256);
  const destinationPlaceId = cleanText(body.destinationPlaceId, 256);
  const rawIntermediates = Array.isArray(body.intermediatePlaceIds) ? body.intermediatePlaceIds : [];
  if (!originPlaceId || !destinationPlaceId || originPlaceId === destinationPlaceId) {
    return json({ error: 'route_requires_distinct_verified_place_ids' }, 400);
  }
  if (rawIntermediates.length > 3) return json({ error: 'too_many_intermediate_stops' }, 400);
  const intermediates = rawIntermediates.map((id) => cleanText(id, 256));
  if (intermediates.some((id) => !id) || new Set([originPlaceId, destinationPlaceId, ...intermediates]).size !== 2 + intermediates.length) {
    return json({ error: 'invalid_or_duplicate_route_place_ids' }, 400);
  }

  const response = await googleFetch(GOOGLE_ROUTES_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.legs.distanceMeters,routes.legs.duration',
    },
    body: JSON.stringify({
      origin: { placeId: originPlaceId },
      destination: { placeId: destinationPlaceId },
      intermediates: intermediates.map((placeId) => ({ placeId })),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
      languageCode: 'ar',
      units: 'METRIC',
    }),
  }, 8000);
  if (!response.ok) return apiError(response.status);
  const data = await response.json();
  const route = data.routes?.[0];
  if (!route || !Number.isFinite(route.distanceMeters) || typeof route.duration !== 'string') {
    return json({ error: 'route_not_found' }, 404);
  }
  return json({
    distanceMeters: route.distanceMeters,
    distanceKm: Math.round((route.distanceMeters / 1000) * 10) / 10,
    duration: route.duration,
    legs: (Array.isArray(route.legs) ? route.legs : []).map((leg) => ({
      distanceMeters: leg.distanceMeters,
      duration: leg.duration,
    })),
    provider: 'Google Routes',
    trafficAware: true,
  });
}
