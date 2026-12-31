// Pages Functions are bundled from functions/ alone, so this value is repeated
// here instead of imported from config/site-origin.mjs. Keep the two in step.
const PUBLISHED_ORIGIN = 'https://alwakeel-limousine.com';

const PLACE_SEARCH_URL =
  'https://al-wakeel-place-search.rixos-limo300.workers.dev/places/search';
const PLACE_SEARCH_BINDING_URL = 'https://place-search.internal/places/search';
const MAX_QUERY_LENGTH = 160;
const MAX_CITY_LENGTH = 100;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: 'origin_not_allowed' }, 403);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 5000) return json({ error: 'request_too_large' }, 413);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  if (JSON.stringify(body).length > 5000) return json({ error: 'request_too_large' }, 413);

  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  const city = typeof body?.city === 'string' ? body.city.trim() : '';
  const lang = body?.lang === 'en' ? 'en' : 'ar';

  if (query.length < 3 || query.length > MAX_QUERY_LENGTH || city.length > MAX_CITY_LENGTH) {
    return json({ error: 'invalid_search_query' }, 400);
  }

  // The Worker answers only the origins it was configured to trust, and it
  // cannot tell this Function apart from any other caller. Every cross-origin
  // browser request was already refused above, so this proxy states the
  // published origin upstream: the address search then works on the custom
  // domain, on the pages.dev copy and on preview deployments without the Worker
  // needing a redeploy for each host.
  const siteOrigin = PUBLISHED_ORIGIN;

  // Prefer Cloudflare's internal Service Binding when configured. The
  // HTTP fallback keeps existing deployments operational until both
  // Pages environments have their matching service binding configured.
  const payloadBody = JSON.stringify({ query, city, lang });
  let response;
  try {
    if (env?.PLACE_SEARCH && typeof env.PLACE_SEARCH.fetch === 'function') {
      response = await env.PLACE_SEARCH.fetch(new Request(PLACE_SEARCH_BINDING_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          origin: siteOrigin,
        },
        body: payloadBody,
      }));
    } else {
      const upstreamUrl = env?.PLACE_SEARCH_URL || PLACE_SEARCH_URL;
      response = await fetch(upstreamUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          origin: siteOrigin,
        },
        body: payloadBody,
      });
    }
  } catch {
    return json({ error: 'place_search_unavailable' }, 503);
  }

  let payload;
  try {
    payload = JSON.parse(await response.text());
  } catch {
    return json({ error: 'invalid_place_search_response' }, 502);
  }

  if (!response.ok) return json(payload, response.status);

  return json({
    ...payload,
    aiEnhanced: false,
    interpretation: 'geospatial_autocomplete',
    needsClarification: false,
    clarificationQuestion: '',
  });
}
