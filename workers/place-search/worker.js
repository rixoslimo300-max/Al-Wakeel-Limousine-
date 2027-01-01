import {
  buildPlaceSearchIdentity,
  getEgyptianPlaceSearchVariants,
  normalizeSearchText,
  rankPlaceCandidates,
  isPlaceNameQuery,
  simplifyAddressQuery,
  findGazetteerMatches,
  gazetteerEntryToFeature,
  gazetteerCityKey,
  normalizeCityText,
  placeTypePriority,
  sanitizePhotonFeatures,
  stripSpatialFiller,
  filterToVerifiedVenueMatches,
} from './core.js';
import { GAZETTEER, GAZETTEER_ATTRIBUTION } from './gazetteer.js';

// The generation of stored answers. Bumping it, together with the identity
// generation in core.js, is how a resolver change reaches phones that already
// searched: v12 is the gazetteer records for the malls and the North Coast
// compound the providers answer with nothing.
export const PLACE_CACHE_VERSION = 'place-ranking-v13';
const POSITIVE_TTL_SECONDS = 60 * 60 * 24 * 30;
const NEGATIVE_TTL_SECONDS = 60 * 3;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 150;
const MAX_QUERY_LENGTH = 160;
const MAX_CITY_LENGTH = 100;
const CLEANUP_BATCH_SIZE = 500;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

function isAllowedOrigin(origin) {
  // A browser always sends Origin on a cross-origin POST. A request without one is
  // a script, so the application's own origin is now mandatory.
  if (!origin) return false;
  if (origin === 'https://al-wakeel-limousine.pages.dev') return true;
  if (origin === 'https://alwakeel-limousine.com') return true;
  if (origin === 'https://www.alwakeel-limousine.com') return true;
  if (origin === 'https://ai-development.al-wakeel-limousine.pages.dev') return true;
  if (origin === 'http://localhost:3000') return true;
  return /^https:\/\/[a-z0-9-]+\.al-wakeel-limousine\.pages\.dev$/.test(origin);
}

function corsHeaders(origin) {
  if (!origin || !isAllowedOrigin(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function expiryIndexKey(prefix, expiresAt, id) {
  return `${prefix}${String(expiresAt).padStart(13, '0')}:${id}`;
}

export class SearchCoordinator {
  constructor(ctx, env = {}) {
    this.ctx = ctx;
    this.env = env;
    this.inFlight = new Map();
    ctx.blockConcurrencyWhile(async () => {
      if (await ctx.storage.getAlarm() === null) {
        await ctx.storage.setAlarm(Date.now() + CLEANUP_INTERVAL_MS);
      }
    });
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method !== 'POST') {
      return json({ error: 'method_not_allowed' }, 405);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400);
    }

    const { cacheKey, query, originalQuery, requestedCity, city, lang, rateKey } = payload ?? {};
    if (url.pathname === '/rate-limit') {
      if (typeof rateKey !== 'string' || !rateKey || rateKey.length > 160) {
        return json({ error: 'invalid_rate_limit_payload' }, 400);
      }
      const limit = payload?.scope === 'route' ? 20 : 120;
      const result = await this.consumeRateLimit(rateKey, limit);
      return json(result, result.allowed ? 200 : 429, {
        'retry-after': String(result.retryAfterSeconds),
      });
    }
    if (url.pathname === '/verify-place') {
      const placeId = typeof payload?.placeId === 'string' ? payload.placeId.trim().slice(0, 256) : '';
      const latitude = Number(payload?.latitude);
      const longitude = Number(payload?.longitude);
      const countryCode = payload?.countryCode;
      if (!placeId || countryCode !== 'EG' || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          latitude < 21.5 || latitude > 31.9 || longitude < 24.5 || longitude > 37.5) {
        return json({ error: 'invalid_verified_place' }, 400);
      }
      const now = Date.now();
      const expiresAt = now + 24 * 60 * 60 * 1000;
      const storageKey = `verified-place:${placeId}`;
      const expiryKey = expiryIndexKey('verified-place-expiry:', expiresAt, await sha256Hex(placeId));
      await this.ctx.storage.put(storageKey, { countryCode: 'EG', latitude, longitude, expiresAt, expiryKey });
      await this.ctx.storage.put(expiryKey, storageKey);
      return json({ verified: true, expiresAt });
    }
    if (url.pathname === '/check-verified-place') {
      const placeIds = Array.isArray(payload?.placeIds) ? payload.placeIds : [];
      if (!placeIds.length || placeIds.length > 5 || placeIds.some((id) => typeof id !== 'string' || !id.trim() || id.length > 256)) {
        return json({ error: 'invalid_place_ids' }, 400);
      }
      const verified = [];
      for (const placeId of placeIds) {
        const stored = await this.ctx.storage.get(`verified-place:${placeId.trim()}`);
        verified.push(Boolean(stored && stored.expiresAt > Date.now() && stored.countryCode === 'EG'));
      }
      return json({ verified: verified.every(Boolean), places: verified });
    }
    if (typeof cacheKey !== 'string' || typeof query !== 'string') {
      return json({ error: 'invalid_search_payload' }, 400);
    }

    const existing = this.inFlight.get(cacheKey);
    if (existing) {
      const shared = await existing;
      return json(shared.body, shared.status);
    }

    const pending = this.resolveSearch({ cacheKey, query, originalQuery, requestedCity, city, lang, rateKey });
    this.inFlight.set(cacheKey, pending);

    try {
      const result = await pending;
      return json(result.body, result.status);
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  async consumeRateLimit(rateKey, limit = RATE_LIMIT) {
    const now = Date.now();
    const result = await this.ctx.storage.transaction(async (transaction) => {
      const storageKey = `rate-window:${rateKey}`;
      const current = await transaction.get(storageKey);
      const windowState = current && current.resetAt > now
        ? current
        : { count: 0, resetAt: now + RATE_WINDOW_MS };

      if (current && current.resetAt <= now && current.expiryKey) {
        await transaction.delete(current.expiryKey);
      }

      windowState.count += 1;
      if (!windowState.expiryKey) {
        windowState.expiryKey = expiryIndexKey('rate-expiry:', windowState.resetAt, rateKey);
        await transaction.put(windowState.expiryKey, storageKey);
      }
      await transaction.put(storageKey, windowState);

      return {
        allowed: windowState.count <= limit,
        retryAfterSeconds: Math.max(1, Math.ceil((windowState.resetAt - now) / 1000)),
        remaining: Math.max(0, limit - windowState.count),
      };
    });

    return result;
  }

  async resolveSearch({ cacheKey, query, originalQuery, requestedCity, city, lang, rateKey }) {
    const now = Date.now();
    const storageKey = `place-result:${cacheKey}`;
    const stored = await this.ctx.storage.get(storageKey);

    if (stored && stored.expiresAt > now) {
      return {
        status: 200,
        body: {
          features: stored.features,
          attribution: stored.attribution,
          cacheHit: true,
          providerCalls: 0,
          searchMode: stored.searchMode || 'standard',
        },
      };
    }

    if (stored) {
      await this.ctx.storage.delete([storageKey, stored.expiryKey].filter(Boolean));
    }

    // Only uncached searches consume the provider-protection quota. Repeated
    // requests served by Durable Object cache remain available without quota burn.
    if (typeof rateKey === 'string' && rateKey) {
      const limit = await this.consumeRateLimit(rateKey);
      if (!limit.allowed) {
        return { status: 429, body: { error: 'rate_limit_exceeded', retryAfterSeconds: limit.retryAfterSeconds } };
      }
    }

    const normalizedQuery = normalizeSearchText(query);
    const normalizedCity = normalizeSearchText(city);
    const searchText = city && !normalizedQuery.includes(normalizedCity) ? `${query} ${city}` : query;
    const variants = getEgyptianPlaceSearchVariants(searchText);
    // Rank against the customer's own words as well as the canonical form: the
    // canonical form is usually transliterated, and Arabic-named place records
    // only match the words the customer actually typed. A describing phrase
    // such as "ورا" is dropped from the search text, so the named place is
    // scored against its own name too.
    const strippedQuery = stripSpatialFiller(originalQuery || searchText);
    const rankQueries = [...new Set([originalQuery, searchText, strippedQuery].filter((value) => typeof value === 'string' && value.trim()))];

    // Verified local records first. A handful of well-known districts and
    // landmarks are missing from the online providers entirely, so answering
    // them from the checked gazetteer is both correct and instant. Only a bare
    // place name qualifies: a house number or an extra word means the customer
    // is describing an address, and that still goes to the providers.
    // Exact matching is the gate here, so a landmark name such as محطة مصر or
    // مكتبة الإسكندرية still resolves even though the venue-word rule keeps it
    // away from the administrative pass.
    const gazetteerQuery = typeof originalQuery === 'string' && originalQuery.trim() ? originalQuery : searchText;
    const gazetteerFeatures = findGazetteerMatches(gazetteerQuery, city, GAZETTEER).map(gazetteerEntryToFeature);
    if (gazetteerFeatures.length) {
      const expiresAt = now + POSITIVE_TTL_SECONDS * 1000;
      const expiryKey = expiryIndexKey('place-expiry:', expiresAt, cacheKey);
      await this.ctx.storage.put(storageKey, {
        features: gazetteerFeatures,
        attribution: GAZETTEER_ATTRIBUTION,
        provider: 'local gazetteer',
        searchMode: 'gazetteer',
        cachedAt: now,
        expiresAt,
        expiryKey,
      });
      await this.ctx.storage.put(expiryKey, storageKey);
      console.log(JSON.stringify({
        event: 'place_search_metric', outcome: 'gazetteer', providerCalls: 0, failedCalls: 0,
        matches: gazetteerFeatures.length, queryLength: normalizedQuery.length,
        hasCityContext: Boolean(normalizedCity),
      }));
      return {
        status: 200,
        body: {
          features: gazetteerFeatures,
          attribution: GAZETTEER_ATTRIBUTION,
          cacheHit: false,
          providerCalls: 0,
          searchMode: 'gazetteer',
        },
      };
    }
    const merged = new Map();
    let providerCalls = 0;
    let failedCalls = 0;
    const providerMetrics = { geoapify: 0, photon: 0, failed: 0, variantsAvailable: variants.length, variantsAttempted: 0 };
    const metricStart = Date.now();
    const emitSearchMetric = (outcome) => console.log(JSON.stringify({
      event: 'place_search_metric', outcome, providerCalls, failedCalls, providerMetrics,
      elapsedMs: Date.now() - metricStart, queryLength: normalizedQuery.length,
      hasCityContext: Boolean(normalizedCity),
    }));

    const fetchVariant = async (variant, options = {}) => {
      let providerCalls = 0;
      providerMetrics.variantsAttempted += 1;
      if (this.env.GEOAPIFY_API_KEY) {
        const geoUrl = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
        geoUrl.searchParams.set('text', variant);
        geoUrl.searchParams.set('filter', 'countrycode:eg');
        geoUrl.searchParams.set('bias', 'rect:24.5,21.5,37.5,31.9');
        geoUrl.searchParams.set('limit', '12');
        geoUrl.searchParams.set('lang', lang === 'en' ? 'en' : 'ar');
        geoUrl.searchParams.set('apiKey', this.env.GEOAPIFY_API_KEY);
        // Geoapify documents type=locality as the administrative pass: postcodes,
        // districts, cities, counties and states.
        if (options.type) geoUrl.searchParams.set('type', options.type);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2200);
        try {
          providerCalls += 1;
          providerMetrics.geoapify += 1;
          const response = await fetch(geoUrl, {
            headers: { accept: 'application/geo+json, application/json' },
            signal: controller.signal,
          });
          if (response.ok) {
            const data = await response.json();
            const normalized = (Array.isArray(data?.features) ? data.features : []).map((feature) => {
              const p = feature?.properties ?? {};
              const coords = feature?.geometry?.coordinates;
              return {
                properties: {
                  osm_type: 'G',
                  osm_id: p.place_id ?? p.datasource?.raw?.osm_id ?? p.id,
                  name: p.name ?? p.address_line1 ?? p.formatted,
                  housenumber: p.housenumber,
                  street: p.street,
                  city: p.city ?? p.town ?? p.village ?? p.municipality ?? p.suburb,
                  state: p.state,
                  country: p.country,
                  // Prefer the specific category (place.neighbourhood, amenity.pitch) so the
                // ranker can tell a district from a sports venue; fall back to result_type.
                osm_value: p.category ?? p.result_type,
                },
                geometry: { coordinates: coords },
              };
            });
            const features = sanitizePhotonFeatures(normalized);
            if (features.length) return { features, failed: false, providerCalls, provider: 'Geoapify' };
          } else {
            providerMetrics.failed += 1;
          }
        } catch {
          providerMetrics.failed += 1;
        } finally {
          clearTimeout(timeout);
        }
      }

      const providerUrl = new URL('https://photon.komoot.io/api/');
      providerUrl.searchParams.set('q', variant);
      providerUrl.searchParams.set('limit', '12');
      providerUrl.searchParams.set('bbox', '24.5,22,37.5,31.8');
      if (lang === 'en') providerUrl.searchParams.set('lang', 'en');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2200);
      try {
        // Count the attempt before awaiting fetch so network errors and timeouts
        // are included in providerCalls just like HTTP responses.
        providerCalls += 1;
        providerMetrics.photon += 1;
        const response = await fetch(providerUrl, {
          method: 'GET',
          headers: {
            accept: 'application/geo+json, application/json',
            'user-agent': 'AlWakeelLimousine-PlaceSearch/1.2',
          },
          signal: controller.signal,
        });
        if (!response.ok) { providerMetrics.failed += 1; return { features: [], failed: true, providerCalls, provider: 'Photon' }; }
        const providerData = await response.json();
        const features = sanitizePhotonFeatures(providerData?.features);
        return { features, failed: false, providerCalls, provider: 'Photon' };
      } catch {
        providerMetrics.failed += 1;
        return { features: [], failed: true, providerCalls, provider: 'Photon' };
      } finally {
        clearTimeout(timeout);
      }
    };

    try {
      // The common path is one geocoder request. Judge the candidates against
      // the full query before deciding that the primary variant was successful:
      // providers can return unrelated Egyptian places for a broad/ambiguous name.
      const primary = await fetchVariant(variants[0] || searchText);
      providerCalls += primary.providerCalls || 1;
      if (primary.failed) failedCalls += primary.providerCalls || 1;
      for (const feature of primary.features) merged.set(feature.id, feature);

      const primaryHasRelevantCandidates =
        rankPlaceCandidates([...merged.values()], rankQueries).length > 0;

      // Fallback variants are independent and therefore run concurrently when
      // the primary provider returned no candidates relevant to the full query.
      if (!primaryHasRelevantCandidates && variants.length > 1) {
        const fallbackResults = await Promise.all(variants.slice(1).map(fetchVariant));
        providerCalls += fallbackResults.reduce((sum, result) => sum + (result.providerCalls || 1), 0);
        for (const result of fallbackResults) {
          if (result.failed) failedCalls += result.providerCalls || 1;
          for (const feature of result.features) {
            if (!merged.has(feature.id)) merged.set(feature.id, feature);
          }
        }
      }

      // Every provider failed: before telling the customer the search is down,
      // try once with house numbers and punctuation removed. A full address with
      // a house number is the query most likely to make both geocoders fail.
      if (merged.size === 0 && failedCalls === providerCalls) {
        const simplified = simplifyAddressQuery(searchText);
        if (simplified && normalizeSearchText(simplified) !== normalizedQuery) {
          const retry = await fetchVariant(simplified);
          providerCalls += retry.providerCalls || 1;
          if (retry.failed) failedCalls += retry.providerCalls || 1;
          for (const feature of retry.features) {
            if (!merged.has(feature.id)) merged.set(feature.id, feature);
          }
        }
      }

      if (merged.size === 0 && failedCalls === providerCalls) {
        emitSearchMetric('provider_failure');
        return {
          status: 503,
          body: { error: 'place_provider_unavailable' },
        };
      }

      // A bare place name such as سموحة or سيدي جابر often comes back as nothing
      // but businesses and venues. Ask the provider for its administrative pass
      // when no place or district record was returned at all, so the ranker has
      // something real to prefer. Costs one extra call, only in that case.
      if (isPlaceNameQuery(query, city) && this.env.GEOAPIFY_API_KEY) {
        const hasPlaceRecord = [...merged.values()].some((feature) => placeTypePriority(feature.category) === 0);
        if (!hasPlaceRecord) {
          // At most two extra requests: the canonical variant, plus the Arabic one when
          // the customer typed Arabic and the canonical form was transliterated.
          // Beyond that the pass costs more than the answer is worth.
          const arabicVariant = variants.find((variant) => /[\u0600-\u06FF]/.test(variant));
          const localityVariants = [...new Set([variants[0] || searchText, arabicVariant].filter(Boolean))].slice(0, 2);
          const localityResults = await Promise.all(localityVariants.map((variant) => fetchVariant(variant, { type: 'locality' })));
          providerCalls += localityResults.reduce((sum, result) => sum + (result.providerCalls || 1), 0);
          for (const result of localityResults) {
            if (result.failed) failedCalls += result.providerCalls || 1;
            for (const feature of result.features) {
              if (!merged.has(feature.id)) merged.set(feature.id, feature);
            }
          }
        }
      }

      let features = rankPlaceCandidates([...merged.values()], rankQueries).slice(0,8);
      // What the customer typed as a city outranks a city the identity builder
      // inferred from the street or district name.
      const guardCity = String(requestedCity || '').trim() || city;
      const normalizedGuardCity = normalizeSearchText(guardCity);
      if (normalizedGuardCity && features.length) {
        // The customer named a city. Keep the results that belong to it, and if
        // none does, return nothing so the form offers the typed address instead
        // of a venue in the wrong city.
        // Cairo and Giza are one built-up area to a customer; Mohandessin is
        // Giza on paper and Cairo in everyday speech.
        const metro = { cairo: ['cairo', 'giza'], giza: ['cairo', 'giza'] };
        const cityTokens = {
          cairo: ['القاهره', 'cairo'], giza: ['الجيزه', 'giza'],
          alexandria: ['الاسكندريه', 'alexandria'], alamein: ['العلمين', 'alamein'],
          portsaid: ['بورسعيد', 'port said'], matruh: ['مطروح', 'matruh', 'marsa matruh'],
        };
        const cityKey = gazetteerCityKey(guardCity);
        const accepted = metro[cityKey] ?? [cityKey];
        const belongs = (feature) => {
          const evidence = [feature.city, feature.state, feature.address].filter(Boolean).join(' ');
          if (!evidence.trim()) return true;
          if (normalizeSearchText(evidence).includes(normalizedGuardCity)) return true;
          const normalizedEvidence = normalizeCityText(evidence);
          return accepted.some((key) => (cityTokens[key] ?? [key])
            .some((token) => normalizedEvidence.includes(token)));
        };
        const matching = features.filter(belongs);
        if (matching.length) {
          features = matching;
        } else if (features.some((feature) => String(feature.city || '').trim() || String(feature.state || '').trim())) {
          emitSearchMetric('city_mismatch');
          features = [];
        }
      }
      // A named venue has to be the venue that was named. If nothing carries the
      // name the customer typed, answer with nothing and let the form keep their
      // text, rather than offering a different shop with a shared word.
      const guardedQuery = stripSpatialFiller(originalQuery || searchText) || originalQuery || searchText;
      const verified = filterToVerifiedVenueMatches(features, guardedQuery);
      if (verified.length !== features.length) {
        console.log(JSON.stringify({
          event: 'place_search_metric', outcome: 'name_guard',
          dropped: features.length - verified.length, kept: verified.length,
        }));
      }
      features = verified;
      emitSearchMetric(features.length ? 'success' : 'no_results');

      const ttl = features.length > 0 ? POSITIVE_TTL_SECONDS : NEGATIVE_TTL_SECONDS;
      const expiresAt = now + ttl * 1000;
      const expiryKey = expiryIndexKey('place-expiry:', expiresAt, cacheKey);
      const cacheValue = {
        features,
        attribution: this.env.GEOAPIFY_API_KEY ? 'Geoapify · © OpenStreetMap contributors' : '© OpenStreetMap contributors · Photon',
        provider: this.env.GEOAPIFY_API_KEY ? 'Geoapify with Photon fallback' : 'Photon',
        searchMode: providerCalls > 1 ? 'expanded' : 'standard',
        cachedAt: now,
        expiresAt,
        expiryKey,
      };

      await this.ctx.storage.put(storageKey, cacheValue);
      await this.ctx.storage.put(expiryKey, storageKey);

      return {
        status: 200,
        body: {
          features,
          attribution: cacheValue.attribution,
          cacheHit: false,
          providerCalls,
          searchMode: cacheValue.searchMode,
        },
      };
    } catch {
      return {
        status: 503,
        body: { error: 'place_search_failed' },
      };
    }
  }

  async alarm() {
    const now = Date.now();
    let needsQuickRetry = false;

    for (const prefix of ['place-expiry:', 'rate-expiry:', 'verified-place-expiry:']) {
      const entries = await this.ctx.storage.list({
        prefix,
        limit: CLEANUP_BATCH_SIZE,
      });
      const keysToDelete = [];

      for (const [indexKey, targetKey] of entries) {
        const timestamp = Number(indexKey.slice(prefix.length).split(':', 1)[0]);
        if (!Number.isFinite(timestamp) || timestamp > now) break;
        if (prefix === 'verified-place-expiry:') {
          const current = await this.ctx.storage.get(targetKey);
          // A newer verification for the same Place ID must not be removed by
          // an older expiry index entry.
          if (current?.expiryKey === indexKey && current.expiresAt <= now) {
            keysToDelete.push(targetKey);
          }
          keysToDelete.push(indexKey);
        } else {
          keysToDelete.push(indexKey, targetKey);
        }
      }

      if (keysToDelete.length > 0) {
        await this.ctx.storage.delete(keysToDelete);
      }

      if (entries.size === CLEANUP_BATCH_SIZE && keysToDelete.length >= CLEANUP_BATCH_SIZE) {
        needsQuickRetry = true;
      }
    }

    await this.ctx.storage.setAlarm(Date.now() + (needsQuickRetry ? 1000 : CLEANUP_INTERVAL_MS));
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const cors = corsHeaders(origin);

    if (!isAllowedOrigin(origin)) {
      return json({ error: 'origin_not_allowed' }, 403);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        ok: true,
        service: 'al-wakeel-place-search',
        providers: {
          fallback: env.GEOAPIFY_API_KEY ? 'geoapify-with-photon-fallback' : 'photon',
          googlePlaces: Boolean(env.GOOGLE_MAPS_API_KEY),
          googleRoutes: Boolean(env.GOOGLE_MAPS_API_KEY),
        },
        storage: 'durable-object-sqlite',
      }, 200, cors);
    }

    const googlePaths = ['/places/autocomplete', '/places/details', '/routes/compute'];
    // No caller in src/ or in .github/workflows posts to these three paths: the
    // app calls POST /places/search, which never leaves this Worker. They proxy
    // the paid Google Places and Routes APIs with the Worker's provider key, so
    // they stay closed until something needs them. The handler below is kept
    // intact for that day; nothing reaches it while this returns 410.
    if (googlePaths.includes(url.pathname)) {
      return json({ error: 'gone' }, 410, cors);
    }
    if (request.method === 'POST' && googlePaths.includes(url.pathname)) {
      if (!env.SEARCH_COORDINATOR) return json({ error: 'service_not_configured' }, 503, cors);
      const contentLength = Number(request.headers.get('content-length') ?? 0);
      if (contentLength > 8000) return json({ error: 'request_too_large' }, 413, cors);
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      const rateKey = await sha256Hex(`google-provider:${ip}:${url.pathname === '/routes/compute' ? 'route' : 'places'}`);
      const coordinator = env.SEARCH_COORDINATOR.get(
        env.SEARCH_COORDINATOR.idFromName('shared-place-search-v1')
      );
      const limitResponse = await coordinator.fetch('https://coordinator/rate-limit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rateKey, scope: url.pathname === '/routes/compute' ? 'route' : 'places' }),
      });
      if (!limitResponse.ok) {
        const retryAfter = limitResponse.headers.get('retry-after') || '600';
        return json({ error: 'rate_limit_exceeded' }, 429, { ...cors, 'retry-after': retryAfter });
      }
      let result;
      try {
        const { handleGooglePlacesAutocomplete, handleGooglePlaceDetails, handleGoogleComputeRoute } =
          await import('./googleMaps.js');
        if (url.pathname === '/places/autocomplete') {
          result = await handleGooglePlacesAutocomplete(request, env);
        } else if (url.pathname === '/places/details') {
          result = await handleGooglePlaceDetails(request, env);
          if (result.ok) {
            const selected = await result.clone().json();
            const verification = await coordinator.fetch('https://coordinator/verify-place', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                placeId: selected.feature?.placeId,
                latitude: selected.feature?.latitude,
                longitude: selected.feature?.longitude,
                countryCode: selected.feature?.country === 'مصر' ? 'EG' : '',
              }),
            });
            if (!verification.ok) return json({ error: 'place_verification_unavailable' }, 503, cors);
          }
        } else {
          let routeBody;
          try { routeBody = await request.clone().json(); } catch {
            return json({ error: 'invalid_json' }, 400, cors);
          }
          const placeIds = [
            routeBody?.originPlaceId,
            routeBody?.destinationPlaceId,
            ...(Array.isArray(routeBody?.intermediatePlaceIds) ? routeBody.intermediatePlaceIds : []),
          ];
          const verification = await coordinator.fetch('https://coordinator/check-verified-place', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ placeIds }),
          });
          const verificationResult = await verification.json();
          if (!verification.ok || verificationResult.verified !== true) {
            return json({ error: 'route_requires_previously_verified_egypt_places' }, 422, cors);
          }
          result = await handleGoogleComputeRoute(request, env);
        }
      } catch (error) {
        console.error('google_maps_provider_error', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'google_provider_unavailable' }, 503, cors);
      }
      const headers = new Headers(result.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      return new Response(result.body, { status: result.status, headers });
    }

    if (request.method !== 'POST' || url.pathname !== '/places/search') {
      return json({ error: 'not_found' }, 404, cors);
    }

    if (!env.SEARCH_COORDINATOR) {
      return json({ error: 'service_not_configured' }, 503, cors);
    }

    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > 8000) return json({ error: 'request_too_large' }, 413, cors);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400, cors);
    }

    const query = typeof body?.query === 'string' ? body.query.trim() : '';
    const city = typeof body?.city === 'string' ? body.city.trim() : '';
    const lang = body?.lang === 'en' ? 'en' : 'ar';

    if (query.length < 2 || query.length > MAX_QUERY_LENGTH || city.length > MAX_CITY_LENGTH) {
      return json({ error: 'invalid_search_query' }, 400, cors);
    }

    const identity = buildPlaceSearchIdentity({ query, city, lang, country: 'eg' });
    if (!identity.canonicalQuery) return json({ error: 'invalid_search_query' }, 400, cors);

    // Bumping this version is how a ranking or provider change takes effect on
    // deploy: cached answers were produced by the previous code and would
    // otherwise be served for the full positive TTL, which is thirty days.
    const cacheKey = await sha256Hex(PLACE_CACHE_VERSION + '|' + identity.keyMaterial);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const rateKey = await sha256Hex(ip);

    const coordinatorId = env.SEARCH_COORDINATOR.idFromName('shared-place-search-v1');
    const coordinator = env.SEARCH_COORDINATOR.get(coordinatorId);

    const result = await coordinator.fetch('https://coordinator/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cacheKey,
        query: identity.canonicalQuery,
        originalQuery: query,
        requestedCity: city,
        city: identity.canonicalCity,
        lang: identity.lang,
        rateKey,
      }),
    });

    const responseHeaders = new Headers(result.headers);
    for (const [key, value] of Object.entries(cors)) responseHeaders.set(key, value);
    responseHeaders.set('cache-control', 'no-store');
    return new Response(result.body, { status: result.status, headers: responseHeaders });
  },
};
