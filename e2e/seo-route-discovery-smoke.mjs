// Live production crawlability regression test for every public content route.
// It runs with JavaScript disabled to model a crawler that reads the response HTML
// without hydration. It never submits bookings or touches customer data.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const SITE = process.env.E2E_SITE_URL || 'https://al-wakeel-limousine.pages.dev';
const serviceSlugs = ['sedan-comfort', 'premium', 'mini-van', 'mini-van-premium', 'van'];
const companySlugs = [
  'about', 'vision', 'privacy-policy', 'company-policy', 'booking-confirmation',
  'pricing-quotes', 'service-category', 'passengers-luggage', 'schedule-pickup',
  'changes-cancellation', 'waiting-emergencies', 'payment',
  'customer-responsibilities', 'communication-complaints', 'terms-updates',
];
const sectionSlugs = ['airport-transfers', 'services', 'daily-rental', 'contact'];
const destinationSlugs = [
  'alexandria-borg-el-arab-airport',
  'alexandria-cairo-airport',
  'alexandria-sphinx-airport',
  'alexandria-north-coast-marina',
  'alexandria-cairo-city',
  'alexandria-alamein-airport',
];
const routes = [
  '/',
  ...serviceSlugs.map((slug) => '/services/' + slug + '/'),
  ...companySlugs.map((slug) => '/' + slug + '/'),
  ...sectionSlugs.map((slug) => '/' + slug + '/'),
  '/destinations/',
  ...destinationSlugs.map((slug) => '/destinations/' + slug + '/'),
];

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
);
const context = await browser.newContext({
  viewport: { width: 400, height: 900 },
  javaScriptEnabled: false,
});
const page = await context.newPage();

try {
  const failures = [];
  for (const route of routes) {
    const url = new URL(route, SITE).href;
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, route + ' must return HTTP 200 without JavaScript');

    const fallback = page.locator('#aw-static-seo-content');
    await fallback.waitFor({ state: 'attached' });
    const headings = fallback.locator('h1');
    assert.equal(await headings.count(), 1, route + ' must expose exactly one static H1');
    const heading = (await headings.first().innerText()).trim();
    assert.ok(heading.length > 0, route + ' must expose a non-empty static H1');

    const text = (await fallback.innerText()).replace(/\\s+/g, ' ').trim();
    assert.ok(text.length >= 80, route + ' must expose meaningful page copy without JavaScript');

    const links = await fallback.locator('a[href]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href') || '').filter(Boolean),
    );
    assert.ok(links.length > 0, route + ' must expose crawlable links without JavaScript');
    assert.ok(
      links.some((href) => href.startsWith('/') || href.startsWith(SITE)),
      route + ' must expose at least one internal HTML link without JavaScript',
    );

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.equal(new URL(canonical || '', SITE).pathname, route, route + ' canonical must match the requested route');
    failures.push({ route, heading, links: links.length, words: (text.match(/[\\p{L}\\p{N}]+/gu) || []).length });
  }

  console.log(
    'No-JavaScript crawlability passed for ' + failures.length + ' public routes. ' +
    'Every route returned HTTP 200 with one H1, meaningful static copy, an internal link and a matching canonical.',
  );
  for (const result of failures) {
    console.log(result.route + ' | links=' + result.links + ' | ' + result.heading);
  }
} finally {
  await context.close();
  await browser.close();
}
