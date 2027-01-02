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
      const staticArchiveImages = noJsPage.locator('#aw-static-seo-content figure[data-archive-photo] img');
      assert.equal(await staticArchiveImages.count(), 3, 'no-JavaScript airport HTML must contain all three contextual archive images');
      for (const image of await staticArchiveImages.all()) await image.scrollIntoViewIfNeeded();
      await noJsPage.waitForFunction(() => {
        const images = Array.from(document.querySelectorAll('#aw-static-seo-content figure[data-archive-photo] img'));
        return images.length === 3 && images.every((image) => image.complete && image.naturalWidth > 0);
      }, { timeout: 20000 });
      const staticArchiveState = await staticArchiveImages.evaluateAll((images) => images.map((image) => ({
        src: image.getAttribute('src'),
        alt: image.alt,
        caption: image.closest('figure')?.querySelector('figcaption')?.textContent?.trim(),
      })));
      assert.deepEqual(staticArchiveState.map((image) => image.src), [
        '/images/borg-airport-archive-event-2024-1.webp',
        '/images/borg-airport-archive-event-2024-2.webp',
        '/images/borg-airport-archive-event-2024-3.webp',
      ], 'no-JavaScript airport HTML must use the three locally hosted WebP archive assets');
      assert.ok(staticArchiveState.every((image) => image.alt.length > 30 && image.caption), 'each static archive image must have a meaningful alt and visible caption');
      assert.equal(await noJsPage.locator('#aw-static-seo-content #destination-section-16 table tbody tr').count(), 12, 'no-JavaScript airport HTML must contain all 12 route-distance rows');
      assert.equal(await staticArchiveImages.evaluateAll((images) => images.filter((image) => image.loading === 'eager').length), 3, 'all no-JavaScript archive images must load eagerly rather than wait for JavaScript-driven lazy-load behavior');
      assert.ok(!staticText.includes('مباني الركاب والطاقة الاستيعابية: ما يهم المسافر') && !staticText.includes('ملخص فني للمطار'), 'no-JavaScript airport content must not retain superseded overlapping sections');
      assert.equal((staticText.match(/1\.2 مليون راكب سنويًا/g) || []).length, 1, 'terminal 1 capacity must appear once in static content');
      assert.equal((staticText.match(/4\.8 ملايين راكب سنويًا/g) || []).length, 1, 'terminal 2 capacity must appear once in static content');
      assert.ok(await noJsPage.locator('#aw-static-seo-content #destination-section-1 ul[aria-label="مصادر هذا القسم"] a').count() >= 4, 'static airport identity facts must expose contextual citations');
      assert.ok(await noJsPage.locator('#aw-static-seo-content #destination-section-16 ul[aria-label="مصادر هذا القسم"] a').count() >= 3, 'static route-distance estimates must expose their supporting route planners');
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
      const archiveImages = jsPage.locator('figure[data-archive-photo] img');
      assert.equal(await archiveImages.count(), 3, 'the airport guide must render all three official archive images');
      for (const image of await archiveImages.all()) await image.scrollIntoViewIfNeeded();
      await jsPage.waitForFunction(() => {
        const images = Array.from(document.querySelectorAll('figure[data-archive-photo] img'));
        return images.length === 3 && images.every((image) => image.complete && image.naturalWidth > 0);
      }, { timeout: 20000 });
      assert.deepEqual(
        await jsPage.locator('figure[data-archive-photo]').evaluateAll((figures) => figures.map((figure) => ({
          section: Number(figure.getAttribute('data-archive-photo')),
          heading: figure.closest('article')?.querySelector('h2')?.textContent?.trim(),
          src: figure.querySelector('img')?.getAttribute('src'),
        }))),
        [
          { section: 3, heading: 'مبنيا الركاب: السعة التصميمية وما تعنيه للمسافر', src: '/images/borg-airport-archive-event-2024-1.webp' },
          { section: 4, heading: 'الاستقبال والمغادرة: منطقة اللقاء ومرافق مبنى الركاب', src: '/images/borg-airport-archive-event-2024-2.webp' },
          { section: 5, heading: 'استقبال المطار: تفاصيل صغيرة تمنع ارتباك الوصول', src: '/images/borg-airport-archive-event-2024-3.webp' },
        ],
        'each archive image must be placed beside the closest relevant explanatory section and served from the site',
      );
      const expectedArchiveDescriptions = [
        'فعالية رسمية بحضور مسؤولين ووفود داخل صالة مبنى الركاب الجديد بمطار برج العرب الدولي — نوفمبر 2024.',
        'كلمة رسمية داخل صالة مبنى الركاب الجديد بمطار برج العرب الدولي، بحضور أعلام مصر ووزارة الطيران المدني — نوفمبر 2024.',
        'مشهد واسع للفعالية داخل قاعة مبنى الركاب الجديد بمطار برج العرب الدولي — نوفمبر 2024.',
      ];
      assert.deepEqual(
        await jsPage.locator('figure[data-archive-photo] figcaption').allTextContents(),
        expectedArchiveDescriptions,
        'the visible archive photo captions must describe the actual content of each photo',
      );
      assert.deepEqual(
        await archiveImages.evaluateAll((images) => images.map((image) => image.alt)),
        [
          'صورة أرشيفية رسمية لصالة مبنى الركاب الجديد بمطار برج العرب الدولي بالإسكندرية، خلال فعالية بحضور مسؤولين ووفود في نوفمبر 2024.',
          'مسؤول يلقي كلمة أمام شاشة عرض داخل صالة مبنى الركاب الجديد بمطار برج العرب الدولي، وبجواره أعلام مصر ووزارة الطيران المدني — صورة أرشيفية، نوفمبر 2024.',
          'مشهد واسع لقاعة مبنى الركاب الجديد بمطار برج العرب الدولي، يظهر الحضور ومنطقة الفعالية داخل الصالة — صورة أرشيفية رسمية، نوفمبر 2024.',
        ],
        'archive image alt text must accurately describe each image',
      );
      for (const image of await archiveImages.all()) {
        const state = await image.evaluate((element) => ({
          loaded: element.complete && element.naturalWidth > 0,
          source: element.currentSrc,
          type: element.currentSrc.split('?')[0].endsWith('.webp'),
        }));
        assert.ok(state.source.startsWith(new URL('/images/', SITE).href), 'archive images must be served from the site local image directory');
        assert.ok(state.type, 'all archive photos must be compressed and served as WebP');
        assert.ok(state.loaded, 'each locally hosted WebP archive image must load successfully in the browser');
      }

      const airportHeadings = await jsPage.locator('article h2').allTextContents();
      assert.equal(airportHeadings.length, 18, 'the airport guide must keep a deliberate 18-section editorial structure');
      assert.ok(airportHeadings.includes('مبنيا الركاب: السعة التصميمية وما تعنيه للمسافر'), 'hydrated content must show the consolidated terminal comparison');
      assert.ok(airportHeadings.includes('المدرج والحقل الجوي: المواصفات الفنية المنشورة'), 'hydrated content must show the focused airfield specifications section');
      assert.ok(!airportHeadings.includes('مباني الركاب والطاقة الاستيعابية: ما يهم المسافر') && !airportHeadings.includes('ملخص فني للمطار'), 'hydrated content must not restore overlapping sections');
      const distanceRows = jsPage.locator('#destination-section-16 table tbody tr');
      assert.equal(await distanceRows.count(), 12, 'the airport guide must publish the 12 reviewed route-distance reference rows');
      assert.ok(await jsPage.locator('#destination-section-1 ul[aria-label="مصادر هذا القسم"] a').count() >= 4, 'airport identity facts must expose their direct supporting sources');
      assert.ok(await jsPage.locator('#destination-section-16 ul[aria-label="مصادر هذا القسم"] a').count() >= 3, 'route-distance estimates must expose their route-planner sources');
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
