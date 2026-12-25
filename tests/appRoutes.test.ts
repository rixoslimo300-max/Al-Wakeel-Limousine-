import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPANY_PAGE_PATHS,
  COMPANY_PAGE_TABS,
  ROUTE_PATHS,
  getTabFromPath,
  normalizePath,
  resolveRoute,
} from '../src/lib/appRoutes';

// A visitor who leaves a menu page, opens something else and presses back must
// come back to the menu page, not to the home screen with the menu address in
// the bar. The back button and the first render share one reader for that.
test('every menu page keeps its own screen', () => {
  for (const [tab, path] of Object.entries(ROUTE_PATHS)) {
    assert.equal(getTabFromPath(path), tab, path + ' must resolve to ' + tab);
    assert.equal(getTabFromPath(path + '/'), tab, path + '/ must resolve to ' + tab);
  }
});

test('every company page keeps its own screen', () => {
  for (const [path, slug] of Object.entries(COMPANY_PAGE_PATHS)) {
    assert.equal(getTabFromPath(path), slug, path + ' must resolve to ' + slug);
    assert.equal(getTabFromPath(path + '/'), slug, path + '/ must resolve to ' + slug);
  }
  assert.equal(COMPANY_PAGE_PATHS['/company-policy'], 'company-policy');
  assert.equal(COMPANY_PAGE_PATHS['/payment'], 'payment');
  assert.equal(COMPANY_PAGE_TABS.size, Object.keys(COMPANY_PAGE_PATHS).length);
});

test('account screens keep their own screen', () => {
  assert.equal(getTabFromPath('/profile'), 'profile');
  assert.equal(getTabFromPath('/my-bookings/'), 'my-bookings');
  assert.equal(getTabFromPath('/admin'), 'admin');
});

test('the home screen answers for the root and for anything unknown', () => {
  assert.equal(getTabFromPath('/'), 'home');
  assert.equal(getTabFromPath(''), 'home');
  assert.equal(getTabFromPath('/book'), 'home');
  assert.equal(getTabFromPath('/a-link-that-does-not-exist'), 'home');
  assert.equal(getTabFromPath('/a-link-that-does-not-exist/'), 'home');
  assert.equal(normalizePath('///'), '/');
});

test('the address is read in one pass for the back button and the first render', () => {
  assert.deepEqual(resolveRoute('/destinations/alexandria-cairo-airport/'), {
    tab: 'home',
    categorySlug: null,
    destinationSlug: 'alexandria-cairo-airport',
    destinationsHubOpen: false,
  });
  assert.deepEqual(resolveRoute('/destinations/'), {
    tab: 'home',
    categorySlug: null,
    destinationSlug: null,
    destinationsHubOpen: true,
  });
  assert.deepEqual(resolveRoute('/services/sedan-comfort/'), {
    tab: 'home',
    categorySlug: 'sedan-comfort',
    destinationSlug: null,
    destinationsHubOpen: false,
  });
  assert.deepEqual(resolveRoute('/services/'), {
    tab: 'services',
    categorySlug: null,
    destinationSlug: null,
    destinationsHubOpen: false,
  });
  assert.deepEqual(resolveRoute('/about/'), {
    tab: 'about',
    categorySlug: null,
    destinationSlug: null,
    destinationsHubOpen: false,
  });
});
