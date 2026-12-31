// Verifies the production HTML before JavaScript and the hydrated React page
// agree on destination content and Airport structured data. This is intentionally
// a live, read-only test: it never submits a booking or touches customer data.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const SITE = process.env.E2E_SITE_URL || SITE_ORIGIN;
const airports = [
  { path: '/destinations/alexandria-borg-el-arab-airport/', name: 'مطار الإسكندرية الدولي', heading: 'ليموزين مطار برج العرب من الإسكندرية واستقبال المطار بسيارة خاصة', code: 'ALY' },
  { path: '/destinations/alexandria-cairo-airport/', name: 'مطار القاهرة الدولي', heading: 'توصيل مطار القاهرة من الإسكندرية واستقبال المطار إلى الإسكندرية', code: 'CAI' },
  { path: '/destinations/alexandria-sphinx-airport/', name: 'مطار سفنكس الدولي', heading: 'ليموزين مطار سفنكس من الإسكندرية واستقبال SPX', code: 'SPX' },
  { path: '/destinations/alexandria-alamein-airport/', name: 'مطار العلمين الدولي', heading: 'ليموزين مطار العلمين والضبعة من الإسكندرية واستقبال DBB', code: 'DBB' },
];

function nodesOf(schema) {
  return Array.isArray(schema?.['@graph']) ? schema['@graph'] : [];
}
function hasType(node, type) {
  return node?.['@type'] === type ||
    (Array.isArray(node?.['@type']) && node['@type'].includes(type));
}
function parseSchema(html) {
  const match = html.match(/<script[^>]*id=["']al-wakeel-schema-ld["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'the HTML must contain the shared JSON-LD script');
  return JSON.parse(match[1]);
}
function verifyAirportSchema(schema, url, expected) {
  const nodes = nodesOf(schema);
  const airportId = url + '#airport';
  const airport = nodes.find((node) => hasType(node, 'Airport') && node['@id'] === airportId);
  assert.ok(airport, url + ' must expose a dedicated Airport entity');
  assert.equal(airport.name, expected.name);
  assert.equal(airport.iataCode, expected.code);
  const service = nodes.find((node) => hasType(node, 'Service') && node['@id'] === url + '#service');
  assert.equal(service?.areaServed?.['@id'], airportId, url + ' Service.areaServed must reference its Airport');
  const page = nodes.find((node) => hasType(node, 'WebPage') && node.url === url);
  assert.equal(page?.about?.['@id'], airportId, url + ' WebPage.about must reference its Airport');
}

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
);
const noJsContext = await browser.newContext({
  viewport: { width: 400, height: 900 },
  javaScriptEnabled: false,
});
const noJsPage = await noJsContext.newPage();
const jsPage = await browser.newPage({ viewport: { width: 400, height: 900 } });

try {
  for (const airport of airports) {
    const url = new URL(airport.path, SITE).href;

    // A crawler with JavaScript disabled must receive the complete guide itself,
    // not an empty React mount point or a noscript-only message.
    const response = await noJsPage.goto(url, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, url + ' must respond with HTTP 200 without JavaScript');
    const staticContent = noJsPage.locator('#aw-static-seo-content');
    await staticContent.waitFor({ state: 'attached' });
    const staticText = (await staticContent.innerText()).replace(/\s+/g, ' ').trim();
    const wordCount = (staticText.match(/[\p{L}\p{N}]+/gu) || []).length;
    assert.ok(wordCount >= 275, url + ' must deliver at least 275 words of static destination content; got ' + wordCount);
    assert.ok(staticText.includes(airport.heading), url + ' must contain the page-specific H1 and static destination copy');
    assert.equal(await noJsPage.locator('#root').innerHTML(), '', url + ' must keep the React mount empty before startup');
    const staticSchema = parseSchema(await noJsPage.content());
    verifyAirportSchema(staticSchema, url, airport);

    // After React starts, the fallback is removed and the same shared schema
    // builder must leave the exact Airport graph intact.
    const hydratedResponse = await jsPage.goto(url, { waitUntil: 'domcontentloaded' });
    assert.equal(hydratedResponse?.status(), 200, url + ' must respond with HTTP 200 with JavaScript');
    await jsPage.waitForSelector('#root main', { timeout: 20000 });
    await jsPage.waitForFunction(() => !document.getElementById('aw-static-seo-content'), { timeout: 10000 });
    const hydratedSchema = await jsPage.locator('#al-wakeel-schema-ld').evaluate((element) =>
      JSON.parse(element.textContent || '{}'),
    );
    verifyAirportSchema(hydratedSchema, url, airport);
    assert.deepEqual(
      hydratedSchema,
      staticSchema,
      url + ' structured data must be identical before and after React hydration',
    );
  }
  console.log('SEO render smoke passed: four airport guides are crawlable without JavaScript and preserve identical Airport schema after React hydration.');
} finally {
  await noJsContext.close();
  await browser.close();
}
