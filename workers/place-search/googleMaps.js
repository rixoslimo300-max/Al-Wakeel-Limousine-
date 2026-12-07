const GOOGLE_API_BASE = 'https://places.googleapis.com/v1';
const GOOGLE_ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function cleanText(value, max = 300) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function mapPlace(place) {
  const components = Array.isArray(place.addressComponents) ? place.addressComponents : [];
  const component = (...types) => components.find((item) => types.some((type) => item.types?.includes(type)));
  const city = component('locality', 'postal_town', 'administrative_area_level_2');
  const state = component('administrative_area_level_1');
  const country = component('country');
  const lat = Number(place.location?.latitude);
  const lng = Number(place.location?.longitude);
  if (!place.id || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 22 || lat > 32 || lng < 24 || lng > 37) {
    return null;
  }
  return {
    id: place.id,
    placeId: place.id,
    name: place.displayName?.text || place.formattedAddress || 'مكان محدد',
    address: place.formattedAddress || '',
    city: city?.longText || '',
    state: state?.longText || '',
    country: country?.longText || 'Egypt',
    latitude: lat,
    longitude: lng,
    category: Array.isArray(place.types) ? place.types[0] || '' : '',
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

export async function handleGooglePlacesAutocomplete(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_places_not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const input = cleanText(body?.input, 160);
  const sessionToken = cleanText(body?.sessionToken, 180);
  const languageCode = body?.languageCode === 'en' ? 'en' : 'ar';
  if (input.length < 3 || !sessionToken) return json({ error: 'invalid_autocomplete_payload' }, 400);

  const response = await googleFetch(`${GOOGLE_API_BASE}/places:autocomplete`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
    },
    body: JSON.stringify({
      input,
      includedRegionCodes: ['eg'],
      languageCode,
      sessionToken,
    }),
  });
  if (!response.ok) return apiError(response.status);
  const data = await response.json();
  const suggestions = (data.suggestions || []).flatMap((item) => {
    const prediction = item.placePrediction;
    if (!prediction?.placeId) return [];
    return [{
      placeId: prediction.placeId,
      text: prediction.text?.text || '',
      primaryText: prediction.structuredFormat?.mainText?.text || prediction.text?.text || '',
      secondaryText: prediction.structuredFormat?.secondaryText?.text || '',
      types: prediction.types || [],
    }];
  }).slice(0, 8);
  return json({ suggestions, provider: 'Google Places' });
}

export async function handleGooglePlaceDetails(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_places_not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const placeId = cleanText(body?.placeId, 256);
  const sessionToken = cleanText(body?.sessionToken, 180);
  if (!placeId) return json({ error: 'invalid_place_id' }, 400);

  const url = `${GOOGLE_API_BASE}/places/${encodeURIComponent(placeId)}${sessionToken ? `?sessionToken=${encodeURIComponent(sessionToken)}` : ''}`;
  const response = await googleFetch(url, {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents,types',
    },
  });
  if (!response.ok) return apiError(response.status);
  const place = mapPlace(await response.json());
  if (!place) return json({ error: 'place_outside_egypt_or_unresolved' }, 422);
  return json({ feature: place, provider: 'Google Places' });
}

export async function handleGoogleComputeRoute(request, env) {
  if (!env.GOOGLE_MAPS_API_KEY) return json({ error: 'google_routes_not_configured' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const originPlaceId = cleanText(body?.originPlaceId, 256);
  const destinationPlaceId = cleanText(body?.destinationPlaceId, 256);
  if (!originPlaceId || !destinationPlaceId) return json({ error: 'route_requires_verified_place_ids' }, 400);
  const intermediates = Array.isArray(body?.intermediatePlaceIds)
    ? body.intermediatePlaceIds.slice(0, 3).map((id) => cleanText(id, 256)).filter(Boolean)
    : [];
  const payload = {
    origin: { placeId: originPlaceId },
    destination: { placeId: destinationPlaceId },
    intermediates: intermediates.map((placeId) => ({ placeId })),
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
    languageCode: 'ar',
    units: 'METRIC',
  };
  const response = await googleFetch(GOOGLE_ROUTES_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.legs.distanceMeters,routes.legs.duration',
    },
    body: JSON.stringify(payload),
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
    legs: (route.legs || []).map((leg) => ({
      distanceMeters: leg.distanceMeters,
      duration: leg.duration,
    })),
    provider: 'Google Routes',
    trafficAware: true,
  });
}
