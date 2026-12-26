// Live production crawlability regression test for every public content route.
// It runs with JavaScript disabled to model a crawler that reads the response HTML
// without hydration. It never submits bookings or touches customer data.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const routes = [
  { path: '/', url: 'https://al-wakeel-limousine.pages.dev/' },
  { path: '/services/sedan-comfort/', url: 'https://al-wakeel-limousine.pages.dev/services/sedan-comfort/' },
  { path: '/services/premium/', url: 'https://al-wakeel-limousine.pages.dev/services/premium/' },
  { path: '/services/mini-van/', url: 'https://al-wakeel-limousine.pages.dev/services/mini-van/' },
  { path: '/services/mini-van-premium/', url: 'https://al-wakeel-limousine.pages.dev/services/mini-van-premium/' },
  { path: '/services/van/', url: 'https://al-wakeel-limousine.pages.dev/services/van/' },
  { path: '/about/', url: 'https://al-wakeel-limousine.pages.dev/about/' },
  { path: '/vision/', url: 'https://al-wakeel-limousine.pages.dev/vision/' },
  { path: '/privacy-policy/', url: 'https://al-wakeel-limousine.pages.dev/privacy-policy/' },
  { path: '/company-policy/', url: 'https://al-wakeel-limousine.pages.dev/company-policy/' },
  { path: '/booking-confirmation/', url: 'https://al-wakeel-limousine.pages.dev/booking-confirmation/' },
  { path: '/pricing-quotes/', url: 'https://al-wakeel-limousine.pages.dev/pricing-quotes/' },
  { path: '/service-category/', url: 'https://al-wakeel-limousine.pages.dev/service-category/' },
  { path: '/passengers-luggage/', url: 'https://al-wakeel-limousine.pages.dev/passengers-luggage/' },
  { path: '/schedule-pickup/', url: 'https://al-wakeel-limousine.pages.dev/schedule-pickup/' },
  { path: '/changes-cancellation/', url: 'https://al-wakeel-limousine.pages.dev/changes-cancellation/' },
  { path: '/waiting-emergencies/', url: 'https://al-wakeel-limousine.pages.dev/waiting-emergencies/' },
  { path: '/payment/', url: 'https://al-wakeel-limousine.pages.dev/payment/' },
  { path: '/customer-responsibilities/', url: 'https://al-wakeel-limousine.pages.dev/customer-responsibilities/' },
  { path: '/communication-complaints/', url: 'https://al-wakeel-limousine.pages.dev/communication-complaints/' },
  { path: '/terms-updates/', url: 'https://al-wakeel-limousine.pages.dev/terms-updates/' },
  { path: '/airport-transfers/', url: 'https://al-wakeel-limousine.pages.dev/airport-transfers/' },
  { path: '/services/', url: 'https://al-wakeel-limousine.pages.dev/services/' },
  { path: '/daily-rental/', url: 'https://al-wakeel-limousine.pages.dev/daily-rental/' },
  { path: '/contact/', url: 'https://al-wakeel-limousine.pages.dev/contact/' },
  { path: '/destinations/', url: 'https://al-wakeel-limousine.pages.dev/destinations/' },
  { path: '/destinations/alexandria-borg-el-arab-airport/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-borg-el-arab-airport/' },
  { path: '/destinations/alexandria-cairo-airport/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-cairo-airport/' },
  { path: '/destinations/alexandria-sphinx-airport/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-sphinx-airport/' },
  { path: '/destinations/alexandria-north-coast-marina/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-north-coast-marina/' },
  { path: '/destinations/alexandria-cairo-city/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-cairo-city/' },
  { path: '/destinations/alexandria-alamein-airport/', url: 'https://al-wakeel-limousine.pages.dev/destinations/alexandria-alamein-airport/' },
];

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 400, height: 900 },
  javaScriptEnabled: false,
});
const page = await context.newPage();

try {
  const results = [];
  for (const entry of routes) {
    const response = await page.goto(entry.url, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, entry.path + ' must return HTTP 200 without JavaScript');

    const fallback = page.locator('#aw-static-seo-content');
    await fallback.waitFor({ state: 'attached' });
    const headings = fallback.locator('h1');
    assert.equal(await headings.count(), 1, entry.path + ' must expose exactly one static H1');
    const heading = (await headings.first().innerText()).trim();
    assert.ok(heading.length > 0, entry.path + ' must expose a non-empty static H1');

    const text = (await fallback.innerText()).replace(/\s+/g, ' ').trim();
    assert.ok(text.length >= 80, entry.path + ' must expose meaningful page copy without JavaScript');

    const links = await fallback.locator('a[href]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href') || '').filter(Boolean),
    );
    assert.ok(links.length > 0, entry.path + ' must expose crawlable links without JavaScript');
    assert.ok(
      links.some((href) => href.startsWith('/') || href.startsWith('https://al-wakeel-limousine.pages.dev/')),
      entry.path + ' must expose at least one internal HTML link without JavaScript',
    );

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.equal(canonical, entry.url, entry.path + ' canonical must match the requested route');
    results.push({ route: entry.path, heading, links: links.length, words: (text.match(/[\p{L}\p{N}]+/gu) || []).length });
  }

  console.log(
    'No-JavaScript crawlability passed for ' + results.length + ' public routes. ' +
    'Every route returned HTTP 200 with one H1, meaningful static copy, an internal link and a matching canonical.',
  );
  for (const result of results) {
    console.log(result.route + ' | links=' + result.links + ' | ' + result.heading);
  }
} finally {
  await context.close();
  await browser.close();
}
