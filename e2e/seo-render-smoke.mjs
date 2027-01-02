// Verifies the production HTML before JavaScript and the hydrated React page
// agree on destination content and Airport structured data. This is intentionally
// a live, read-only test: it never submits a booking or touches customer data.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { SITE_ORIGIN } from '../config/site-origin.mjs';
import { DESTINATION_PAGES } from '../src/data/destinationPages.ts';

const SITE = process.env.E2E_SITE_URL || SITE_ORIGIN;
// The heading is read from the page data itself: a copy written here goes stale
// the moment the page copy changes, and then the check fails on a page that is
// right.
const headingOf = (slug) => DESTINATION_PAGES[slug].h1;
const airports = [
  { path: '/destinations/alexandria-borg-el-arab-airport/', name: 'مطار الإسكندرية الدولي', heading: headingOf('alexandria-borg-el-arab-airport'), code: 'ALY' },
  { path: '/destinations/alexandria-cairo-airport/', name: 'مطار القاهرة الدولي', heading: headingOf('alexandria-cairo-airport'), code: 'CAI' },
  { path: '/destinations/alexandria-sphinx-airport/', name: 'مطار سفنكس الدولي', heading: headingOf('alexandria-sphinx-airport'), code: 'SPX' },
  { path: '/destinations/alexandria-alamein-airport/', name: 'مطار العلمين الدولي', heading: headingOf('alexandria-alamein-airport'), code: 'DBB' },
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
function verifyOrganizationSchema(schema) {
  const nodes = nodesOf(schema);
  const organization = nodes.find((node) => node['@id'] === new URL('/#organization', SITE).href);
  assert.ok(organization, 'the homepage must expose one stable Organization/LocalBusiness entity');
  assert.ok(hasType(organization, 'Organization'), 'the company entity must retain Organization type');
  assert.ok(hasType(organization, 'LocalBusiness'), 'the same company entity must retain LocalBusiness type');
  assert.equal(organization.legalName, 'شركة الوكيل لخدمات الليموزين والنقل السياحى');
  assert.deepEqual(organization.sameAs, ['https://www.linkedin.com/company/al-wakeel-limousine/']);
  assert.equal(organization.logo, new URL('/brand-mark.svg', SITE).href);
  assert.equal(organization.address?.streetAddress, 'أبراج قمراية – رشدي – طريق الجيش');
  assert.equal(organization.address?.addressLocality, 'الإسكندرية');
  assert.equal(organization.address?.addressCountry, 'EG');
  assert.equal(organization.email, 'info@alwakeel-limousine.com');

  const contactEmails = (organization.contactPoint || []).map((point) => point.email).filter(Boolean);
  for (const email of [
    'info@alwakeel-limousine.com',
    'booking@alwakeel-limousine.com',
    'customer-care@alwakeel-limousine.com',
    'reservations@alwakeel-limousine.com',
  ]) {
    assert.ok(contactEmails.includes(email), 'organization schema must retain the verified contact address ' + email);
  }

  const previousAddress = organization.additionalProperty;
  assert.equal(previousAddress?.name, 'Previous business address (historical; not current)');
  assert.equal(previousAddress?.value, '29 شارع الإقبال – برج طه');
  return organization;
}

function assertCurrentAddressVisibleAndPreviousAddressHidden(visibleText, context, { requireCurrent = true } = {}) {
  // The prerendered HTML carries the page copy, not the React footer, so the
  // office address is not in the no-JavaScript text at all. The rule that has to
  // hold there is the one about the old address: it must never be visible.
  if (requireCurrent) {
    assert.ok(visibleText.includes('أبراج قمراية'), context + ' must show the current office location');
  }
  assert.ok(!visibleText.includes('29 شارع الإقبال'), context + ' must not show the previous street address');
  assert.ok(!visibleText.includes('برج طه'), context + ' must not show the previous building name');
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
  const homeUrl = new URL('/', SITE).href;

  // The former address is retained only as explicitly historical structured
  // data. It must never reappear in visible copy or be mistaken for the current office.
  const homeResponse = await noJsPage.goto(homeUrl, { waitUntil: 'domcontentloaded' });
  assert.equal(homeResponse?.status(), 200, 'homepage must respond without JavaScript');
  const staticHomeSchema = parseSchema(await noJsPage.content());
  verifyOrganizationSchema(staticHomeSchema);
  // The current office address belongs in the server-rendered homepage copy,
  // where crawlers can read it without running JavaScript. The former address
  // remains historical structured metadata only and must never appear as copy.
  const staticHomeText = await noJsPage.locator('body').innerText();
  assertCurrentAddressVisibleAndPreviousAddressHidden(staticHomeText, 'static homepage');

  const hydratedHomeResponse = await jsPage.goto(homeUrl, { waitUntil: 'domcontentloaded' });
  assert.equal(hydratedHomeResponse?.status(), 200, 'homepage must respond with JavaScript');
  await jsPage.waitForSelector('#root main', { timeout: 20000 });
  await jsPage.waitForFunction(() => !document.getElementById('aw-static-seo-content'), { timeout: 10000 });
  const hydratedHomeSchema = await jsPage.locator('#al-wakeel-schema-ld').evaluate((element) =>
    JSON.parse(element.textContent || '{}'),
  );
  verifyOrganizationSchema(hydratedHomeSchema);
  assert.deepEqual(hydratedHomeSchema, staticHomeSchema, 'organization identity must be identical before and after hydration');
  // The footer is a deferred section: it mounts when the reader reaches it, so the
  // office address only exists in the text once the page has been scrolled.
  await jsPage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await jsPage.waitForTimeout(1200);
  const hydratedHomeText = await jsPage.locator('body').innerText();
  assertCurrentAddressVisibleAndPreviousAddressHidden(hydratedHomeText, 'hydrated homepage');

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
    if (airport.code === 'ALY') {
      const staticVisuals = noJsPage.locator('#aw-static-seo-content figure[data-destination-visual] img');
      assert.equal(await staticVisuals.count(), 4, 'no-JavaScript airport HTML must contain the four contextual visuals');
      for (const image of await staticVisuals.all()) await image.scrollIntoViewIfNeeded();
      await noJsPage.waitForFunction(() => {
        const images = Array.from(document.querySelectorAll('#aw-static-seo-content figure[data-destination-visual] img'));
        return images.length === 4 && images.every((image) => image.complete && image.naturalWidth > 0);
      }, { timeout: 20000 });
      const staticArchiveState = await noJsPage.locator('#aw-static-seo-content figure[data-destination-visual] img').evaluateAll((images) => images.map((image) => ({
        src: image.getAttribute('src') || '',
        alt: image.alt,
        caption: image.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || '',
      })));
      assert.ok(staticArchiveState.every((image) => image.alt.length > 30 && image.caption), 'every static visual must have a meaningful alt and visible caption');
      assert.ok(staticArchiveState.filter((image) => !image.src.endsWith('.svg')).every((image) => image.src.endsWith('.webp')), 'static raster visuals must be served as WebP');

      assert.ok(!staticText.includes('مباني الركاب والطاقة الاستيعابية: ما يهم المسافر') && !staticText.includes('ملخص فني للمطار'), 'no-JavaScript airport content must not retain superseded overlapping sections');
      assert.equal((staticText.match(/1\.2 مليون راكب سنويًا/g) || []).length, 1, 'terminal 1 capacity must appear once in static content');
      assert.equal((staticText.match(/4\.8 ملايين راكب سنويًا/g) || []).length, 1, 'terminal 2 capacity must appear once in static content');
      assert.ok(await noJsPage.locator('#aw-static-seo-content #destination-section-1 ul[aria-label="مصادر هذا القسم"] a').count() >= 4, 'static airport identity facts must expose contextual citations');
      assert.ok(!staticText.includes('تصور بصري لفئة SUV') && !staticText.includes('رسم توضيحي لآلية التنسيق'), 'static airport copy must not expose internal image provenance disclaimers');
      const staticQuickNavPosition = await noJsPage.locator('#aw-static-seo-content nav[aria-label="محتويات دليل مطار برج العرب"]').evaluate((nav) => {
        const pricing = nav.parentElement.querySelector('section[aria-label="الفئات والأسعار"]');
        return Boolean(pricing && (nav.compareDocumentPosition(pricing) & Node.DOCUMENT_POSITION_FOLLOWING));
      });
      assert.equal(staticQuickNavPosition, true, 'static quick navigation must appear after the introduction and before pricing');
    }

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

    if (airport.code === 'ALY') {
      const archiveImages = jsPage.locator('figure[data-destination-visual] img');
      assert.equal(await archiveImages.count(), 4, 'the airport guide must render its four contextual visuals');
      for (const image of await archiveImages.all()) await image.scrollIntoViewIfNeeded();
      await jsPage.waitForFunction(() => {
        const images = Array.from(document.querySelectorAll('figure[data-destination-visual] img'));
        return images.length === 4 && images.every((image) => image.complete && image.naturalWidth > 0);
      }, { timeout: 20000 });
      const hydratedVisuals = await jsPage.locator('figure[data-destination-visual]').evaluateAll((figures) => figures.map((figure) => ({
        section: Number(figure.getAttribute('data-destination-visual')),
        src: figure.querySelector('img')?.getAttribute('src') || '',
      })));
      assert.deepEqual(
        hydratedVisuals.map((visual) => visual.section),
        [1, 4, 6, 7],
        'each contextual visual must stay beside its own explanatory section',
      );
      assert.deepEqual(
        hydratedVisuals.slice(0, 3),
        [
          { section: 1, src: '/images/borg-airport-archive-event-2024-1.webp' },
          { section: 4, src: '/illustrations/borg-airport-route-context.svg' },
          { section: 6, src: '/illustrations/borg-airport-pickup-process.svg' },
        ],
        'airport archive and explanatory diagrams must use their local stable asset paths',
      );
      assert.match(
        hydratedVisuals[3]?.src || '',
        /^\\/assets\\/fleet_toyota_corolla-[A-Za-z0-9_-]+\\.webp$/,
        'the fleet photograph must use its locally bundled, content-hashed WebP asset',
      );
      const visualStates = await jsPage.locator('figure[data-destination-visual]').evaluateAll((figures) => figures.map((figure) => ({
        src: figure.querySelector('img')?.getAttribute('src') || '',
        alt: figure.querySelector('img')?.getAttribute('alt') || '',
        caption: figure.querySelector('figcaption')?.textContent?.trim() || '',
      })));
      assert.ok(visualStates.every((visual) => visual.alt.length > 30), 'every contextual visual must carry a meaningful alt text');
      assert.ok(visualStates.every((visual) => visual.caption.length > 0), 'every contextual visual must carry a visible caption');
      assert.ok(visualStates.filter((visual) => !visual.src.endsWith('.svg')).every((visual) => visual.src.endsWith('.webp')), 'raster visuals must be served as WebP');
      for (const image of await jsPage.locator('figure[data-destination-visual] img').all()) {
        const state = await image.evaluate((element) => ({
          loaded: element.complete && element.naturalWidth > 0,
          source: element.currentSrc,
        }));
        assert.ok(state.source.startsWith(new URL('/', SITE).href), 'visuals must be served from the site');
        assert.ok(state.loaded, 'every local visual must load successfully in the browser');
      }

      const expectedHeadings = DESTINATION_PAGES[airport.path.split('/')[2]].sections.map((section) => section.heading);
      const airportHeadings = await jsPage.locator('article h2').allTextContents();
      assert.deepEqual(airportHeadings, expectedHeadings, 'the airport guide must render every reviewed section heading from the page data');
      assert.ok(!airportHeadings.includes('مباني الركاب والطاقة الاستيعابية: ما يهم المسافر') && !airportHeadings.includes('ملخص فني للمطار'), 'hydrated content must not restore overlapping sections');
      assert.ok(await jsPage.locator('#destination-section-1 ul[aria-label="مصادر هذا القسم"] a').count() >= 4, 'airport identity facts must expose their direct supporting sources');
      const visibleText = await jsPage.locator('body').innerText();
      assert.ok(!visibleText.includes('تصور بصري لفئة SUV'), 'the customer page must not expose internal image disclaimers');
      assert.ok(!visibleText.includes('رسم توضيحي لآلية التنسيق'), 'the customer page must not expose internal illustration disclaimers');
      const quickNavPosition = await jsPage.getByRole('heading', { name: 'انتقل مباشرة إلى ما تحتاجه' }).evaluate((heading) => {
        const nav = heading.closest('nav');
        const pricing = nav.parentElement.querySelector('section[aria-label="الفئات والأسعار"]');
        return Boolean(pricing && (nav.compareDocumentPosition(pricing) & Node.DOCUMENT_POSITION_FOLLOWING));
      });
      assert.equal(quickNavPosition, true, 'quick navigation must appear after the introduction and before pricing');
    }
  }
  console.log('SEO render smoke passed: four airport guides are crawlable without JavaScript and preserve identical Airport schema after React hydration.');
} finally {
  await noJsContext.close();
  await browser.close();
}
