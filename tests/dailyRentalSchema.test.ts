import assert from 'node:assert/strict';
import test from 'node:test';
import { DAILY_RENTAL_FARES } from '../shared/pricing-fares.js';
import { buildDailyRentalServiceNode, buildHomeSchemaGraph } from '../src/data/seoCatalog';

const origin = 'https://al-wakeel-limousine.pages.dev';

test('daily rental is described in schema with the published package figures', () => {
  const node = buildDailyRentalServiceNode(origin);
  assert.equal(node['@type'], 'Service');
  assert.equal(node['@id'], `${origin}/#daily-rental`);
  assert.deepEqual(node.provider, { '@id': `${origin}/#organization` });
  const offers = node.offers as Array<Record<string, unknown>>;
  const packages = Object.values(DAILY_RENTAL_FARES);
  assert.equal(offers.length, packages.length);
  packages.forEach((pkg, index) => {
    assert.equal(offers[index].price, pkg.price, 'the schema price must be the published price');
    assert.equal(offers[index].priceCurrency, 'EGP');
    assert.equal(offers[index].name, pkg.titleAr);
    assert.ok(String(offers[index].description).includes(String(pkg.maxHours)));
    assert.ok(String(offers[index].description).includes(String(pkg.maxKm)));
  });
});

test('the home graph connects the daily rental offer to the organization', () => {
  const graph = buildHomeSchemaGraph(origin)['@graph'] as Array<Record<string, unknown>>;
  const org = graph.find((node) => Array.isArray(node['@type']) && (node['@type'] as string[]).includes('Organization'))!;
  const daily = graph.find((node) => node['@id'] === `${origin}/#daily-rental`);
  assert.ok(daily, 'the home graph must carry the daily rental service');
  assert.deepEqual(org.makesOffer, { '@id': `${origin}/#daily-rental` });
  // Prices only come from the shared catalog: nothing hard-coded per package.
  const serialized = JSON.stringify(daily);
  for (const pkg of Object.values(DAILY_RENTAL_FARES)) {
    assert.ok(serialized.includes(String(pkg.price)));
  }
});
