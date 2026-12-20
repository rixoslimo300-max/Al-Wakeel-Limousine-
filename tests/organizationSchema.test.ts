import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORGANIZATION_TYPES,
  buildHomeSchemaGraph,
  buildOrganizationNode,
  buildServiceCategorySchemaGraph,
} from '../src/data/seoCatalog';
import { COMPANY_WHATSAPP_NUMBER } from '../src/lib/companyContact';
import { COMPANY_SEO } from '../src/lib/companyInfo';

const origin = 'https://al-wakeel-limousine.pages.dev';

test('the company is one Organization and LocalBusiness entity with a contact point', () => {
  const node = buildOrganizationNode(origin);
  assert.deepEqual(node['@type'], ['Organization', 'LocalBusiness']);
  assert.deepEqual([...ORGANIZATION_TYPES], ['Organization', 'LocalBusiness']);
  assert.equal(node['@id'], `${origin}/#organization`);
  assert.equal(node.name, COMPANY_SEO.fullName);
  assert.equal(node.alternateName, COMPANY_SEO.nameEn);
  assert.equal(node.telephone, COMPANY_WHATSAPP_NUMBER);
  const contact = node.contactPoint as Record<string, unknown>;
  assert.equal(contact['@type'], 'ContactPoint');
  assert.equal(contact.telephone, COMPANY_WHATSAPP_NUMBER);
  assert.equal(contact.contactType, 'customer service');
  // No official profile exists, so no sameAs link is published.
  assert.equal('sameAs' in node, false);
});

test('every page graph carries the same organization id and no invented sameAs', () => {
  const home = buildHomeSchemaGraph(origin)['@graph'] as Array<Record<string, unknown>>;
  const service = buildServiceCategorySchemaGraph('premium', origin)['@graph'] as Array<Record<string, unknown>>;
  const homeOrg = home.find((node) => Array.isArray(node['@type']) && (node['@type'] as string[]).includes('Organization'));
  const serviceOrg = service.find((node) => Array.isArray(node['@type']) && (node['@type'] as string[]).includes('Organization'));
  assert.ok(homeOrg && serviceOrg, 'both graphs must publish the organization node');
  assert.equal(homeOrg['@id'], serviceOrg['@id']);
  assert.equal('sameAs' in homeOrg, false);
  assert.equal('sameAs' in serviceOrg, false);
  // The home page offers the service catalog; a category page does not repeat it.
  assert.ok(homeOrg.hasOfferCatalog);
  assert.equal(serviceOrg.hasOfferCatalog, undefined);
  const serialized = JSON.stringify([home, service]);
  assert.doesNotMatch(serialized, /facebook\.com|instagram\.com|twitter\.com|x\.com\/|tiktok\.com|linkedin\.com/);
});
