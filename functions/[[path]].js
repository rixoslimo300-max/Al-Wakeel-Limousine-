// A wrong link used to answer 200 with the home page. Google reads that as a
// page that exists, and the visitor stays on an address that is not real. The
// owner's rule is that a wrong link lands on the home page, so that stays: it
// now answers with a real 301 instead of a copy of the home page under a made-up
// address.
//
// Real pages are untouched. Each public page is prerendered to its own document
// and the app screens are named in functions/_lib/known-app-routes.js, so the
// only requests that reach the redirect are the ones the site does not serve.
import { isKnownAppRoute } from './_lib/known-app-routes.js';

/** The path a document declares as its own, or null when it declares none. */
function declaredCanonicalPath(html) {
  const match = /<link\s+rel="canonical"\s+href="([^"]+)"/i.exec(html);
  if (!match) return null;
  try {
    return new URL(match[1]).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return null;
  }
}

function homeRedirect(url) {
  return Response.redirect(new URL('/', url).toString(), 301);
}

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();

  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || isKnownAppRoute(path)) return next();

  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  // Files (llms.txt, the verification file, share images, redirect rules) are
  // served exactly as Pages answered them.
  if (!contentType.includes('text/html')) return response;
  if (response.status !== 200 && response.status !== 404) return response;

  // The shell document declares the home page as its canonical address. A
  // prerendered page declares its own, so anything still pointing home was the
  // fallback: the address does not exist.
  const declared = declaredCanonicalPath(await response.clone().text());
  if (declared !== null && declared !== '/') return response;

  return homeRedirect(url);
}
