import assert from 'node:assert/strict';
import test from 'node:test';
import { EXACT_ROUTES, isKnownAppRoute } from '../functions/_lib/known-app-routes.js';
import { ROUTE_PATHS } from '../src/lib/appRoutes';
import { INSTALL_LINK_PATH } from '../src/lib/installLink';
import { SITEMAP_PAGES } from '../config/sitemap-pages.mjs';

/**
 * The catch-all Function sends an address it does not recognise to the home
 * page with a 301. Public pages are prerendered to their own document, so Pages
 * serves them without help; the screens that live only inside the app have no
 * document and must be named, or a real screen would answer as a wrong link.
 */

const normalize = (path: string) => path.replace(/\/+$/, '') || '/';
const prerendered = new Set(SITEMAP_PAGES.map((page: { path: string }) => normalize(page.path)));

test('every app screen without its own document is recognised as a real address', () => {
  const named = Object.values(ROUTE_PATHS)
    .map(normalize)
    .filter((path) => !prerendered.has(path));

  assert.ok(named.includes('/profile'), 'the account screen must be covered by this test');
  assert.ok(named.includes('/my-bookings'), 'the bookings screen must be covered by this test');
  assert.ok(named.includes('/admin'), 'the admin panel must be covered by this test');

  for (const path of named) {
    assert.ok(isKnownAppRoute(path), path + ' must not be treated as a wrong link');
    assert.ok(isKnownAppRoute(path + '/'), path + '/ must not be treated as a wrong link');
  }
});

test('the standalone booking page and the install link are real addresses', () => {
  for (const path of ['/book', INSTALL_LINK_PATH]) {
    assert.ok(isKnownAppRoute(path), path + ' must not be treated as a wrong link');
    assert.ok(isKnownAppRoute(path + '/'), path + '/ must not be treated as a wrong link');
  }
});

test('the admin panel keeps every address beneath it', () => {
  assert.ok(isKnownAppRoute('/admin'));
  assert.ok(isKnownAppRoute('/admin/bookings'));
  assert.ok(isKnownAppRoute('/admin/bookings/'));
});

test('a link the site does not serve is not a screen', () => {
  for (const path of ['/a-link-that-does-not-exist', '/booking-form', '/services/unknown-car', '/about-us']) {
    assert.equal(isKnownAppRoute(path), false, path + ' must be answered as a wrong link');
  }
});

test('the prerendered pages are not listed as app-only screens', () => {
  for (const path of EXACT_ROUTES) {
    assert.equal(prerendered.has(normalize(path)), false,
      path + ' is prerendered to its own document, so it does not belong in the app-only list');
  }
});
