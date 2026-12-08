import {
  buildPlaceSearchIdentity,
  getEgyptianPlaceSearchVariants,
  normalizeSearchText,
  sanitizePhotonFeatures,
} from './core.js';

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
  if (!origin) return true;
  if (origin === 'https://al-wakeel-limousine.pages.dev') return true;
  if (origin === 'https://wakeel-limousine.pages.dev') return true;
  if (origin === 'https://ai-development.al-wakeel-limousine.pages.dev') return true;
  if (origin === 'http://localhost:3000') return true;
  return /^https:\/\/[a-z0-9-]+\.(?:al-wakeel-limousine|wakeel-limousine)\.pages\.dev$/.test(origin);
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

    if (url.pathname === '/rate-limit') {
      return this.checkRateLimit(request);
    }

    if (request.method !== 'POST') {
      return json({ error: 'method_not_allowed' }, 405);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400);
    }

    const { cacheKey, query, city, lang } = payload ?? {};
    if (typeof cacheKey !== 'string' || typeof query !== 'string') {
      return json({ error: 'invalid_search_payload' }, 400);
    }

    const existing = this.inFlight.get(cacheKey);
    if (existing) {
      const shared = await existing;
      return json(shared.body, shared.status);
    }

    const pending = this.resolveSearch({ cacheKey, query, city, lang });
    this.inFlight.set(cacheKey, pending);

    try {
      const result = await pending;
      return json(result.body, result.status);
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  async checkRateLimit(request) {
    const { rateKey } = await request.json();
    if (typeof rateKey !== 'string' || !rateKey) {
      return json({ allowed: false, retryAfterSeconds: RATE_WINDOW_MS / 1000 }, 429);
    }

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
        allowed: windowState.count <= RATE_LIMIT,
        retryAfterSeconds: Math.max(1, Math.ceil((windowState.resetAt - now) / 1000)),
        remaining: Math.max(0, RATE_LIMIT - windowState.count),
      };
    });

    return json(result, result.allowed ? 200 : 429);
  }

  async resolveSearch({ cacheKey, query, city, lang }) {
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

    const normalizedQuery = normalizeSearchText(query);
    const normalizedCity = normalizeSearchText(city);
    const searchText = city && !normalizedQuery.includes(normalizedCity) ? `${query} ${city}` : query;
    const variants = getEgyptianPlaceSearchVariants(searchText);
    const merged = new Map();
    let providerCalls = 0;
    let failedCalls = 0;

    const fetchVariant = async (variant) => {
      let providerCalls = 0;
      let geoapifyFailed = false;
      if (this.env.GEOAPIFY_API_KEY) {
        const geoUrl = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
        geoUrl.searchParams.set('text', variant);
        geoUrl.searchParams.set('filter', 'countrycode:eg');
        geoUrl.searchParams.set('bias', 'rect:24.5,21.5,37.5,31.9');
        geoUrl.searchParams.set('limit', '12');
        geoUrl.searchParams.set('lang', lang === 'en' ? 'en' : 'ar');
        geoUrl.searchParams.set('apiKey', this.env.GEOAPIFY_API_KEY);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        try {
          providerCalls += 1;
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
                  osm_value: p.result_type ?? p.category,
                },
                geometry: { coordinates: coords },
              };
            });
            const features = sanitizePhotonFeatures(normalized);
            if (features.length) return { features, failed: false, providerCalls, provider: 'Geoapify' };
          } else {
            geoapifyFailed = true;
          }
        } catch {
          geoapifyFailed = true;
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
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const response = await fetch(providerUrl, {
          method: 'GET',
          headers: {
            accept: 'application/geo+json, application/json',
            'user-agent': 'AlWakeelLimousine-PlaceSearch/1.2',
          },
          signal: controller.signal,
        });
        providerCalls += 1;
        if (!response.ok) return { features: [], failed: true, providerCalls, provider: 'Photon' };
        const providerData = await response.json();
        const features = sanitizePhotonFeatures(providerData?.features);
        return { features, failed: false, providerCalls, provider: 'Photon' };
      } catch {
        return { features: [], failed: true, providerCalls, provider: 'Photon' };
      } finally {
        clearTimeout(timeout);
      }
    };

    try {
      // The common path is one geocoder request. Only expand when the exact,
      // context-preserving query produces no usable Egyptian candidates.
      const primary = await fetchVariant(variants[0] || searchText);
      providerCalls += primary.providerCalls || 1;
      if (primary.failed) failedCalls += primary.providerCalls || 1;
      for (const feature of primary.features) merged.set(feature.id, feature);

      // Fallback variants are independent and therefore run concurrently.
      if (merged.size === 0 && variants.length > 1) {
        const fallbackResults = await Promise.all(variants.slice(1).map(fetchVariant));
        providerCalls += fallbackResults.reduce((sum, result) => sum + (result.providerCalls || 1), 0);
        for (const result of fallbackResults) {
          if (result.failed) failedCalls += result.providerCalls || 1;
          for (const feature of result.features) {
            if (!merged.has(feature.id)) merged.set(feature.id, feature);
          }
        }
      }

      if (merged.size === 0 && failedCalls === providerCalls) {
        return {
          status: 503,
          body: { error: 'place_provider_unavailable' },
        };
      }

      const queryText = normalizeSearchText(searchText);
      const queryTokens = [...new Set(queryText.split(' ').filter((token) => token.length > 1))];
      const tokenMatch = (token, field) => {
        if (!field) return 0;
        if (field.includes(token)) return 1;
        // tolerate a single common typing/transliteration error on meaningful tokens
        if (token.length < 5) return 0;
        const words = field.split(' ');
        return words.some((word) => word.length >= 5 && Math.abs(word.length - token.length) <= 1
          && (() => { let edits=0, i=0, j=0; while(i<token.length&&j<word.length){if(token[i]===word[j]){i++;j++;continue;} edits++; if(edits>1)return false; if(token.length>word.length)i++; else if(word.length>token.length)j++; else {i++;j++;}} return edits + (i<token.length||j<word.length?1:0) <= 1; })()) ? 0.72 : 0;
      };
      const features = [...merged.values()]
        .map((feature, index) => {
          const name = normalizeSearchText(feature.name);
          const address = normalizeSearchText(feature.address);
          const locality = normalizeSearchText(`${feature.city} ${feature.state}`);
          const category = normalizeSearchText(feature.category);
          const nameCoverage = queryTokens.reduce((sum, token) => sum + tokenMatch(token, name), 0);
          const addressCoverage = queryTokens.reduce((sum, token) => sum + tokenMatch(token, address), 0);
          const localityCoverage = queryTokens.reduce((sum, token) => sum + tokenMatch(token, locality), 0);
          const phrase = name === queryText ? 18 : name.startsWith(queryText) ? 12 : name.includes(queryText) ? 8 : 0;
          const coverage = Math.max(1, queryTokens.length);
          const completeness = (nameCoverage * 7 + addressCoverage * 2.5 + localityCoverage * 1.5) / coverage;
          const specificity = /airport|مطار/.test(queryText) && /airport|مطار/.test(category) ? 4 : 0;
          const score = phrase + completeness + specificity;
          return { feature, index, score, matched: Math.max(nameCoverage, addressCoverage, localityCoverage) };
        })
        .filter((item) => queryTokens.length < 2 || item.matched > 0)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, 8)
        .map(({ feature }) => feature);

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

    for (const prefix of ['place-expiry:', 'rate-expiry:']) {
      const entries = await this.ctx.storage.list({
        prefix,
        limit: CLEANUP_BATCH_SIZE,
      });
      const keysToDelete = [];

      for (const [indexKey, targetKey] of entries) {
        const timestamp = Number(indexKey.slice(prefix.length).split(':', 1)[0]);
        if (!Number.isFinite(timestamp) || timestamp > now) break;
        keysToDelete.push(indexKey, targetKey);
      }

      if (keysToDelete.length > 0) {
        await this.ctx.storage.delete(keysToDelete);
      }

      if (entries.size === CLEANUP_BATCH_SIZE && keysToDelete.length === CLEANUP_BATCH_SIZE * 2) {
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
      return json({ ok: true, service: 'al-wakeel-place-search', provider: env.GEOAPIFY_API_KEY ? 'geoapify-with-photon-fallback' : 'photon', storage: 'durable-object-sqlite' }, 200, cors);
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

    const cacheKey = await sha256Hex(identity.keyMaterial);
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const rateKey = await sha256Hex(ip);

    const coordinatorId = env.SEARCH_COORDINATOR.idFromName('shared-place-search-v1');
    const coordinator = env.SEARCH_COORDINATOR.get(coordinatorId);

    const rateResponse = await coordinator.fetch('https://coordinator/rate-limit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rateKey }),
    });

    if (!rateResponse.ok) {
      return json({ error: 'rate_limit_exceeded' }, 429, {
        ...cors,
        'retry-after': '600',
      });
    }

    const result = await coordinator.fetch('https://coordinator/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        cacheKey,
        query: identity.canonicalQuery,
        city: identity.canonicalCity,
        lang: identity.lang,
      }),
    });

    const responseHeaders = new Headers(result.headers);
    for (const [key, value] of Object.entries(cors)) responseHeaders.set(key, value);
    responseHeaders.set('cache-control', 'no-store');
    return new Response(result.body, { status: result.status, headers: responseHeaders });
  },
};
