/**
 * First-party Firebase Auth helper proxy for Cloudflare Pages.
 * Firebase requires a transparent proxy (not an HTTP redirect) when authDomain
 * is the app's own origin and the app is hosted outside Firebase Hosting.
 */
const FIREBASE_AUTH_ORIGIN = 'https://gen-lang-client-0549936851.firebaseapp.com';

export async function onRequest({ request }) {
  const incomingUrl = new URL(request.url);
  if (!incomingUrl.pathname.startsWith('/__/auth/')) {
    return new Response('Not found', { status: 404 });
  }

  const upstreamUrl = new URL(
    incomingUrl.pathname + incomingUrl.search,
    FIREBASE_AUTH_ORIGIN
  );

  const headers = new Headers(request.headers);
  headers.delete('host');

  const upstreamRequest = new Request(upstreamUrl.toString(), {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    duplex: 'half',
    redirect: 'manual'
  });

  try {
    const upstreamResponse = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set('cache-control', 'no-store');
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders
    });
  } catch (error) {
    console.error('Firebase Auth proxy request failed:', error);
    return new Response('Firebase Authentication service is temporarily unavailable.', {
      status: 502,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
    });
  }
}
