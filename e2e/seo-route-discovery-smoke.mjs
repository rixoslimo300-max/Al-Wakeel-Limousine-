// Live production crawlability regression test for every public content route.
// It runs with JavaScript disabled to model a crawler that reads the response HTML
// without hydration. It never submits bookings or touches customer data.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const routes = [
  { path: '/', url: SITE_ORIGIN + '/' },
  { path: '/services/sedan-comfort/', url: SITE_ORIGIN + '/services/sedan-comfort/' },
  { path: '/services/premium/', url: SITE_ORIGIN + '/services/premium/', expectedPhrases: ['4 ركاب مع حتى 3 حقائب', '5 ركاب مع حتى حقيبة واحدة'], forbiddenPhrases: ['4 ركاب مع 1–3 حقائب'] },
  { path: '/services/mini-van/', url: SITE_ORIGIN + '/services/mini-van/' },
  { path: '/services/mini-van-premium/', url: SITE_ORIGIN + '/services/mini-van-premium/', expectedPhrases: ['خمسة ركاب مع حتى حقيبة واحدة'], forbiddenPhrases: ['خمسة ركاب مع حقيبة واحدة كحد أقصى'] },
  { path: '/services/van/', url: SITE_ORIGIN + '/services/van/' },
  { path: '/about/', url: SITE_ORIGIN + '/about/' },
  { path: '/vision/', url: SITE_ORIGIN + '/vision/' },
  { path: '/privacy-policy/', url: SITE_ORIGIN + '/privacy-policy/' },
  { path: '/company-policy/', url: SITE_ORIGIN + '/company-policy/' },
  { path: '/booking-confirmation/', url: SITE_ORIGIN + '/booking-confirmation/' },
  { path: '/pricing-quotes/', url: SITE_ORIGIN + '/pricing-quotes/' },
  { path: '/service-category/', url: SITE_ORIGIN + '/service-category/' },
  { path: '/passengers-luggage/', url: SITE_ORIGIN + '/passengers-luggage/' },
  { path: '/schedule-pickup/', url: SITE_ORIGIN + '/schedule-pickup/' },
  { path: '/changes-cancellation/', url: SITE_ORIGIN + '/changes-cancellation/' },
  { path: '/waiting-emergencies/', url: SITE_ORIGIN + '/waiting-emergencies/' },
  { path: '/payment/', url: SITE_ORIGIN + '/payment/' },
  { path: '/customer-responsibilities/', url: SITE_ORIGIN + '/customer-responsibilities/' },
  { path: '/communication-complaints/', url: SITE_ORIGIN + '/communication-complaints/' },
  { path: '/terms-updates/', url: SITE_ORIGIN + '/terms-updates/' },
  { path: '/airport-transfers/', url: SITE_ORIGIN + '/airport-transfers/' },
  { path: '/services/', url: SITE_ORIGIN + '/services/' },
  { path: '/daily-rental/', url: SITE_ORIGIN + '/daily-rental/' },
  { path: '/contact/', url: SITE_ORIGIN + '/contact/' },
  { path: '/destinations/', url: SITE_ORIGIN + '/destinations/' },
  { path: '/destinations/alexandria-borg-el-arab-airport/', url: SITE_ORIGIN + '/destinations/alexandria-borg-el-arab-airport/' },
  { path: '/destinations/alexandria-cairo-airport/', url: SITE_ORIGIN + '/destinations/alexandria-cairo-airport/' },
  { path: '/destinations/alexandria-sphinx-airport/', url: SITE_ORIGIN + '/destinations/alexandria-sphinx-airport/' },
  { path: '/destinations/alexandria-north-coast-marina/', url: SITE_ORIGIN + '/destinations/alexandria-north-coast-marina/' },
  { path: '/destinations/alexandria-cairo-city/', url: SITE_ORIGIN + '/destinations/alexandria-cairo-city/' },
  { path: '/destinations/alexandria-alamein-airport/', url: SITE_ORIGIN + '/destinations/alexandria-alamein-airport/' },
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
    for (const phrase of entry.expectedPhrases || []) {
      assert.ok(text.includes(phrase), entry.path + ' must expose current capacity wording: ' + phrase);
    }
    for (const phrase of entry.forbiddenPhrases || []) {
      assert.ok(!text.includes(phrase), entry.path + ' must not expose retired or misleading capacity wording: ' + phrase);
    }

    const links = await fallback.locator('a[href]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href') || '').filter(Boolean),
    );
    const internalLinks = links.filter((href) =>
      href.startsWith('/') || href.startsWith(SITE_ORIGIN + '/'),
    );
    assert.ok(
      internalLinks.length >= 5,
      entry.path + ' must expose at least five useful internal HTML links without JavaScript',
    );

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.equal(canonical, entry.url, entry.path + ' canonical must match the requested route');
    results.push({ route: entry.path, heading, links: links.length, words: (text.match(/[\p{L}\p{N}]+/gu) || []).length });
  }

  console.log(
    'No-JavaScript crawlability passed for ' + results.length + ' public routes. ' +
    'Every route returned HTTP 200 with one H1, meaningful static copy, at least five internal links and a matching canonical.',
  );
  for (const result of results) {
    console.log(result.route + ' | links=' + result.links + ' | ' + result.heading);
  }
} finally {
  await context.close();
  await browser.close();
}
