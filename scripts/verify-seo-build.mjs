import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  COMPANY_BRAND_AR,
  SEO_DESCRIPTION_MAX_CHARS,
  SEO_DESCRIPTION_MIN_CHARS,
  SEO_TITLE_MAX_CHARS,
  TITLE_SUFFIX_AR,
} from '../config/seo-limits.mjs';
import {
  INSTALL_PAGE_TITLE,
  INSTALL_SHARE_DESCRIPTION,
  INSTALL_SHARE_IMAGE_ALT,
  INSTALL_SHARE_IMAGE_HEIGHT,
  INSTALL_SHARE_IMAGE_PATH,
  INSTALL_SHARE_IMAGE_WIDTH,
  INSTALL_SHARE_TITLE,
} from '../config/install-share.mjs';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const dist = join(process.cwd(), 'dist');
// Internal links are either root-relative or absolute on the published origin.
const publishedOriginPattern = SITE_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const serviceSlugs = ['sedan-comfort', 'premium', 'mini-van', 'mini-van-premium', 'van'];
const destinationSlugs = [
  'alexandria-borg-el-arab-airport',
  'alexandria-cairo-airport',
  'alexandria-sphinx-airport',
  'alexandria-north-coast-marina',
  'alexandria-cairo-city',
  'alexandria-alamein-airport',
];

const destinationOgImages = {
  'alexandria-borg-el-arab-airport': 'og/destination-alexandria-borg-el-arab-airport.jpg',
  'alexandria-cairo-airport': 'og/destination-alexandria-cairo-airport.jpg',
  'alexandria-sphinx-airport': 'og/destination-alexandria-sphinx-airport.jpg',
  'alexandria-north-coast-marina': 'og/destination-alexandria-north-coast-marina.jpg',
  'alexandria-cairo-city': 'og/destination-alexandria-cairo-city.jpg',
  'alexandria-alamein-airport': 'og/destination-alexandria-alamein-airport.png',
};

const destinationFactMarkers = {
  'alexandria-borg-el-arab-airport': ["4 سبتمبر 2025","HEBA","HEAX","ALY","HBE","16 سبتمبر 2026","31 يوليو 2024","عام 2010","24 ألف متر مربع","1.2 مليون راكب سنويًا","40 ألف متر مربع","4.8 ملايين راكب سنويًا","6 ملايين راكب سنويًا","35 كيلومترًا","تسع حارات مرورية لكل اتجاه","40 كيلومترًا"],
  'alexandria-cairo-airport': ['مبنى الركاب 1', 'مبنى الركاب 2', 'مبنى الركاب 3', '31,434,571', '31,146,265', '232,981', '227,156', '0.93%', '2.56%', '26 ديسمبر 2026', '13 مطارًا دوليًا', 'المسافرين المصريين'],
  'alexandria-sphinx-airport': ['الكيلو 45', 'المتحف المصري الكبير', 'Fly Jordan', 'Flynas', 'سبع رحلات أسبوعيًا', 'يوليو 2026'],
  'alexandria-north-coast-marina': [
    '100 كيلومتر غرب الإسكندرية',
    'عام 1986',
    '44 مقبرة أثرية',
    'العصرين الهلنستي والروماني',
    'الفوروم الروماني',
    'الحمام الدائري',
    'الحمام الروماني',
    'البازيليكا',
    'صهاريج المياه',
    'المحال التجارية',
    'بعثة أثرية مصرية',
    'عام 2023',
    '18 مقبرة إلى جانب دفنات سطحية',
    'مركزًا للزوار',
    'السيارات الكهربائية',
    'مخزنًا متحفيًا',
    'مقرًا إداريًا',
    '48,917 فدانًا',
    '3 ملايين نسمة',
    'طريق وادي النطرون إلى الضبعة',
    '14 كم من الطريق الدولي',
    'أنشطة ثقافية وسياحية وصناعية وبحثية',
    'جامعة أهلية',
    'فنادق عالمية',
    'محطة مياه',
    'شبكات صرف صحي وكهرباء',
  ],
  'alexandria-cairo-city': ['القاهرة الكبرى', 'محافظة الجيزة'],
  'alexandria-alamein-airport': [
    'DBB',
    'مدينة الضبعة',
    'مطار برج العرب',
    '4,000 متر',
    '45 مترًا',
    '600 راكب في الساعة',
    '45 طائرة',
    '500 ألف راكب',
    'ممرين',
    'ترماكين',
    'ستة كاونترات',
    'سيرين للحقائب عند الوصول',
    'سيرًا واحدًا للمغادرة',
    'محطة للخدمات الأرضية',
    'محطة لتموين الوقود',
    'محطة للكهرباء',
    '400 سيارة',
    '150 حافلة',
    'برج المراقبة',
    '28 يوليو 2023',
    '400 راكب في الساعة',
    'ممر جديد',
    '4 كم',
    '4 نوفمبر 2024',
    'شهادة ترخيص واعتماد كمطارات دولية',
    'تفتيش دوري',
    'متطلبات المنظمة الدولية للطيران المدني (ICAO)',
    'دمج صالات السفر والوصول المحلي والدولي',
    'بوابات بيومترية',
    '266,593',
    '169,541',
    '57%',
    '3,193',
    '2,542',
    '26%',
    '15 شركة طيران',
    'كاونترات متحركة',
    'تطوير سيور الحقائب',
  ],
};

const companySlugs = [
  'about', 'vision', 'privacy-policy', 'company-policy', 'booking-confirmation',
  'pricing-quotes', 'service-category', 'passengers-luggage', 'schedule-pickup',
  'changes-cancellation', 'waiting-emergencies', 'payment',
  'customer-responsibilities', 'communication-complaints', 'terms-updates',
];
const publicRoutes = [
  { path: '/', file: 'index.html', kind: 'home' },
  ...serviceSlugs.map((slug) => ({ path: '/services/' + slug + '/', file: 'services/' + slug + '/index.html', kind: 'service' })),
  ...companySlugs.map((slug) => ({ path: '/' + slug + '/', file: slug + '/index.html', kind: 'company' })),
  ...[
    { path: '/airport-transfers', file: 'airport-transfers/index.html' },
    { path: '/services', file: 'services/index.html' },
    { path: '/daily-rental', file: 'daily-rental/index.html' },
    { path: '/contact', file: 'contact/index.html' },
  ].map((entry) => ({ ...entry, path: entry.path + '/', kind: 'section' })),
  { path: '/destinations/', file: 'destinations/index.html', kind: 'destination' },
  ...destinationSlugs.map((slug) => ({ path: '/destinations/' + slug + '/', file: 'destinations/' + slug + '/index.html', kind: 'destination' })),
];

function readDistFile(relativePath) {
  const fullPath = join(dist, relativePath);
  assert.ok(existsSync(fullPath), 'Missing production artifact: ' + relativePath);
  return readFileSync(fullPath, 'utf8');
}
function findTags(html, tagName, attribute, value) {
  const tags = html.match(new RegExp('<' + tagName + '\\b[^>]*>', 'gi')) || [];
  return tags.filter((tag) => {
    const match = tag.match(new RegExp("\\b" + attribute + "=['\"]([^'\"]*)['\"]", "i"));
    return match && match[1] === value;
  });
}
function getAttribute(tag, attribute) {
  const match = tag.match(new RegExp("\\b" + attribute + "=['\"]([^'\"]*)['\"]", "i"));
  return match ? match[1] : '';
}
function getJsonLd(html, id) {
  const scripts = html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  const matching = scripts.filter((tag) => {
    const idMatch = tag.match(/\bid=["']([^"']+)["']/i);
    return idMatch && idMatch[1] === id;
  });
  assert.equal(matching.length, 1, 'Expected exactly one JSON-LD script #' + id);
  const content = matching[0].replace(/^<script\b[^>]*>/i, '').replace(/<\/script>$/i, '');
  return JSON.parse(content);
}
function graphNodes(schema) {
  return Array.isArray(schema['@graph']) ? schema['@graph'] : [];
}
function hasType(node, type) {
  return node && (node['@type'] === type || (Array.isArray(node['@type']) && node['@type'].includes(type)));
}

const canonicalByRoute = new Map();
const seenTitles = new Map();
const seenDescriptions = new Map();
for (const route of publicRoutes) {
  const html = readDistFile(route.file);
  const titles = html.match(/<title>[\s\S]*?<\/title>/gi) || [];
  assert.equal(titles.length, 1, route.path + ': exactly one title is required');
  const title = titles[0].replace(/<[^>]+>/g, '').trim();
  assert.ok(title, route.path + ': title must not be empty');
  // A search result cuts the title at about 60 characters, so anything past that
  // is written for nobody. The limit is counted in characters, not bytes, because
  // an Arabic letter is one character and two bytes.
  const titleLength = [...title].length;
  assert.ok(
    titleLength <= SEO_TITLE_MAX_CHARS,
    route.path + ': title must be at most ' + SEO_TITLE_MAX_CHARS + ' characters; found ' + titleLength
  );
  // One brand suffix for every page. A second, hand-appended suffix is how the
  // same page came to answer with two different brands.
  assert.ok(
    title.endsWith(TITLE_SUFFIX_AR),
    route.path + ': title must end with the one brand suffix "' + TITLE_SUFFIX_AR.trim() + '"; found "' + title + '"'
  );
  if (seenTitles.has(title)) {
    assert.fail(route.path + ': title duplicates ' + seenTitles.get(title));
  }
  seenTitles.set(title, route.path);

  const descriptions = findTags(html, 'meta', 'name', 'description');
  assert.equal(descriptions.length, 1, route.path + ': exactly one meta description is required');
  assert.ok(getAttribute(descriptions[0], 'content').trim(), route.path + ': description must not be empty');
  // Bing's site scan reports a description outside 70-160 characters, so the gate
  // holds every page to that range instead of letting the copy drift past it.
  const descriptionText = getAttribute(descriptions[0], 'content').trim();
  const descriptionLength = [...descriptionText].length;
  assert.ok(
    descriptionLength >= SEO_DESCRIPTION_MIN_CHARS && descriptionLength <= SEO_DESCRIPTION_MAX_CHARS,
    route.path + ': meta description must be ' + SEO_DESCRIPTION_MIN_CHARS + '-' + SEO_DESCRIPTION_MAX_CHARS
      + ' characters; found ' + descriptionLength
  );
  if (seenDescriptions.has(descriptionText)) {
    assert.fail(route.path + ': meta description duplicates ' + seenDescriptions.get(descriptionText));
  }
  seenDescriptions.set(descriptionText, route.path);

  const canonicals = findTags(html, 'link', 'rel', 'canonical');
  assert.equal(canonicals.length, 1, route.path + ': exactly one canonical URL is required');
  const canonical = new URL(getAttribute(canonicals[0], 'href'));
  assert.equal(canonical.pathname, route.path, route.path + ': canonical path must match the route');
  assert.equal(canonical.search, '', route.path + ': canonical must not contain query parameters');
  assert.equal(canonical.hash, '', route.path + ': canonical must not contain a fragment');
  canonicalByRoute.set(route.path, canonical);

  const ogUrls = findTags(html, 'meta', 'property', 'og:url');
  assert.equal(ogUrls.length, 1, route.path + ': exactly one og:url is required');
  assert.equal(getAttribute(ogUrls[0], 'content'), canonical.href, route.path + ': og:url must match canonical');

  const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
  assert.equal(h1s.length, 1, route.path + ': exactly one prerendered H1 is required');
  assert.ok(h1s[0].replace(/<[^>]+>/g, '').trim(), route.path + ': H1 must not be empty');
  // A heading or a link inside <noscript> is not part of the document a crawler
  // parses, which is how the home page came to be reported as having no H1 and
  // how the pages it linked to were never discovered. The single H1 and the
  // whole copy therefore sit in ordinary HTML, hidden until src/main.tsx removes
  // the block before React paints, and turned back on without JavaScript by the
  // <noscript> style that travels with it.
  const staticStart = html.indexOf('<div id="aw-static-seo-content"');
  assert.notEqual(staticStart, -1, route.path + ': crawlable static HTML must exist outside the React root');
  assert.ok(
    html.indexOf(h1s[0]) > staticStart,
    route.path + ': the single H1 must live inside the crawlable static copy'
  );
  assert.doesNotMatch(
    html,
    /<noscript>\s*<div id=["']aw-static-seo-content/i,
    route.path + ': the crawlable copy must not sit inside <noscript>, where a crawler never reads it'
  );
  assert.match(
    html,
    /<div id=["']aw-static-seo-content["'][^>]*style=["']display:none["']/i,
    route.path + ': the crawlable copy must stay hidden from the first paint, or it flashes as a wall of text before the app boots'
  );
  assert.match(
    html,
    /<noscript><style>#aw-static-seo-content\{display:block !important\}<\/style><\/noscript>/i,
    route.path + ': a browser without JavaScript must still see the crawlable copy'
  );
  assert.match(
    html,
    /<script src="\/boot-recovery\.js"/i,
    route.path + ': boot-recovery.js must ship, so a failed app entry reveals the crawlable copy instead of a blank page'
  );
  assert.match(html, /<div id=["']root["']><\/div>/i, route.path + ': React mount point must remain empty before client startup');
  const staticBlockStart = html.indexOf('<div id="aw-static-seo-content"');
  const staticBlockEnd = html.indexOf('<!--/aw-static-seo-->', staticBlockStart);
  const staticBlockBodyEnd = html.indexOf('</body>', staticBlockStart);
  // HTML minifiers may remove boundary comments; in that case inspect the
  // remaining document rather than silently treating the static block as empty.
  const staticBlock = staticBlockStart >= 0
    ? html.slice(
        staticBlockStart,
        staticBlockEnd > staticBlockStart
          ? staticBlockEnd
          : staticBlockBodyEnd > staticBlockStart ? staticBlockBodyEnd : html.length
      )
    : '';
  const staticInternalLinks = staticBlock.match(new RegExp('href=["\'](?:/|' + publishedOriginPattern + ')', 'gi')) || [];
  assert.ok(
    staticInternalLinks.length >= 5,
    route.path + ': static HTML must provide at least five internal links for reliable route discovery; found ' + staticInternalLinks.length
  );

  const schema = getJsonLd(html, 'al-wakeel-schema-ld');
  const nodes = graphNodes(schema);
  const webPages = nodes.filter((node) => hasType(node, 'WebPage'));
  assert.equal(webPages.length, 1, route.path + ': JSON-LD must describe exactly one current WebPage');
  assert.equal(webPages[0].url, canonical.href, route.path + ': JSON-LD WebPage URL must match canonical');
  assert.ok(nodes.some((node) => hasType(node, 'LocalBusiness')), route.path + ': LocalBusiness entity must be connected');
  assert.ok(nodes.some((node) => hasType(node, 'WebSite')), route.path + ': WebSite entity must be connected');
  if (route.kind === 'home') {
    const businessNode = nodes.find((node) => hasType(node, 'LocalBusiness'));
    const servedAreas = JSON.stringify(businessNode?.areaServed || []);
    assert.match(servedAreas, /مطار العلمين الدولي/, 'Home LocalBusiness schema must include El Alamein Airport');
    assert.match(servedAreas, /DBB/, 'Home LocalBusiness schema must include DBB airport code');
  }
  // Internal linking: every content page must reach the company entity, and the
  // service and destination pages must reach each other's hub, in the served
  // HTML itself (not only after hydration).
  if (route.kind === 'service' || route.kind === 'destination') {
    assert.match(html, /href="\/about\/"/, route.path + ': must link to the company entity page');
    if (route.path !== '/destinations/') {
      assert.match(html, /href="\/destinations\/"/, route.path + ': must link to the destinations hub');
    }
  }
  if (route.path === '/destinations/') {
    for (const slug of serviceSlugs) {
      assert.match(html, new RegExp('href="/services/' + slug + '/"'), '/destinations/: must link to every service category');
    }
    assert.doesNotMatch(html, /href="\/el-alamein-airport\/"/, '/destinations/: must link directly to the canonical DBB destination page, not its legacy redirect');
  }
  if (route.kind === 'service' || (route.kind === 'destination' && route.path !== '/destinations/')) {
    const faqNode = nodes.find((node) => hasType(node, 'FAQPage'));
    assert.ok(faqNode, route.path + ': must publish the page\'s own questions as FAQPage');
    const questions = Array.isArray(faqNode.mainEntity) ? faqNode.mainEntity : [];
    assert.ok(questions.length > 0, route.path + ': FAQPage must carry at least one question');
    for (const question of questions) {
      assert.ok(typeof question.name === 'string' && question.name.trim(), route.path + ': every question needs its visible text');
      assert.ok(question.acceptedAnswer && typeof question.acceptedAnswer.text === 'string' && question.acceptedAnswer.text.trim(), route.path + ': every question needs its visible answer');
      assert.ok(html.includes(question.name), route.path + ': the FAQ question text must also be visible on the page');
    }
  }
  if (route.kind === 'service' || route.kind === 'section') {
    const staticStart = html.indexOf('<div id="aw-static-seo-content" class="aw-static-seo-content');
    assert.notEqual(staticStart, -1, route.path + ': crawlable static HTML must exist');
    const staticEnd = html.indexOf('<!--/aw-static-seo-->', staticStart);
    assert.notEqual(staticEnd, -1, route.path + ': crawlable static HTML must close');
    const visibleText = html.slice(staticStart, staticEnd)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const wordCount = (visibleText.match(/[\p{L}\p{N}]+/gu) || []).length;
    const minimumWords = route.kind === 'service' || route.kind === 'section' ? 275 : 150;
    assert.ok(wordCount >= minimumWords, route.path + ': page-specific crawlable copy must contain at least ' + minimumWords + ' words; found ' + wordCount);
    assert.match(visibleText, /السعر|عرض سعر|السعة|الركاب|الحقائب|الباقة|المسار/, route.path + ': content must answer a customer decision');
  }
  if ((route.kind === 'destination' && route.path !== '/destinations/') || route.path === '/el-alamein-airport/') {
    const staticStart = html.indexOf('<div id="aw-static-seo-content" class="aw-static-seo-content');
    assert.notEqual(staticStart, -1, route.path + ': crawlable static HTML must exist');
    const staticEnd = html.indexOf('<!--/aw-static-seo-->', staticStart);
    assert.notEqual(staticEnd, -1, route.path + ': crawlable static HTML must close');
    const visibleText = html.slice(staticStart, staticEnd)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const wordCount = (visibleText.match(/[\p{L}\p{N}]+/gu) || []).length;
    assert.ok(wordCount >= 275, route.path + ': destination landing copy must exceed the 274-word content threshold; found ' + wordCount);
    assert.match(html, /مصادر المعلومات/, route.path + ': destination guide must expose its source references');
    assert.match(html, /href="https?:\/\//, route.path + ': destination guide must link to at least one external source');
    const destinationSlug = route.path.split('/')[2];
    if (destinationSlug === 'alexandria-borg-el-arab-airport') {
      assert.match(html, /class="aw-arrival-steps"/, route.path + ': airport handover steps must be prerendered as text');
      assert.doesNotMatch(html, /تصور بصري لسيارة SUV سوداء أمام مبنى مطار/, route.path + ': removed illustrative vehicle hero and its provenance disclaimer must not leak into crawler HTML');
      assert.equal((html.match(/data-destination-visual="/g) || []).length, 4, route.path + ': four contextual visuals must be placed beside their relevant sections');
      assert.equal((html.match(/src="\/images\/borg-airport-archive-event-2024-1\.webp"/g) || []).length, 1, route.path + ': one attributed airport archive photograph should be used without repetitive event imagery');
      assert.match(html, /src="\/illustrations\/borg-airport-route-context\.svg"/, route.path + ': route context illustration must be prerendered locally');
      assert.match(html, /src="\/illustrations\/borg-airport-pickup-process\.svg"/, route.path + ': pickup process illustration must be prerendered locally');
      assert.match(html, /src="\/src\/assets\/images\/fleet_toyota_corolla\.webp"/, route.path + ': local fleet image must be prerendered');
      const requiredVisualFiles = [
        'images/borg-airport-archive-event-2024-1.webp',
        'illustrations/borg-airport-route-context.svg',
        'illustrations/borg-airport-pickup-process.svg',
        'src/assets/images/fleet_toyota_corolla.webp',
      ];
      for (const relativePath of requiredVisualFiles) {
        const absolutePath = join(dist, relativePath);
        assert.ok(existsSync(absolutePath), route.path + ': missing local visual asset ' + relativePath);
        if (relativePath.endsWith('.webp')) {
          assert.ok(readFileSync(absolutePath).byteLength < 500 * 1024, route.path + ': WebP visual exceeds 500 KiB: ' + relativePath);
        }
      }
      for (const retiredArchiveImage of ['images/borg-airport-archive-event-2024-2.webp', 'images/borg-airport-archive-event-2024-3.webp']) {
        assert.equal(existsSync(join(dist, retiredArchiveImage)), false, route.path + ': unused repetitive archive image must not ship');
      }
      assert.doesNotMatch(html, /civilaviation\.gov\.eg\/News\/e9c09efd-44c2-4587-9bb5-c4971b56dccb\/20241110_1034252(?:10|25|41)_1397\.jpg/, route.path + ': archive images must not hotlink the Ministry site');
      assert.match(html, /aria-label="محتويات دليل مطار برج العرب"/, route.path + ': navigable contents must be present');
      const quickNavTag = html.match(/<nav\b[^>]*aria-label="محتويات دليل مطار برج العرب"[^>]*>/);
      const pricingTag = html.match(/<section\b[^>]*aria-label="الفئات والأسعار"[^>]*>/);
      assert.ok(quickNavTag && pricingTag && html.indexOf(quickNavTag[0]) < html.indexOf(pricingTag[0]), route.path + ': quick navigation must appear before pricing and long-form guide sections');
      assert.match(html, /id="destination-section-1"/, route.path + ': section anchors must be present in prerendered HTML');
      assert.match(visibleText, /مبنيا الركاب: السعة التصميمية وما تعنيه للمسافر/, route.path + ': terminal capacities must be consolidated in one comparison section');
      assert.doesNotMatch(visibleText, /مباني الركاب والطاقة الاستيعابية: ما يهم المسافر|ملخص فني للمطار|المدرج والحقل الجوي: المواصفات الفنية المنشورة/, route.path + ': superseded overlapping terminal and technical sections must be removed');
      assert.equal((visibleText.match(/1\.2 مليون راكب سنويًا/g) || []).length, 1, route.path + ': terminal 1 design capacity must be stated once');
      assert.equal((visibleText.match(/4\.8 ملايين راكب سنويًا/g) || []).length, 1, route.path + ': terminal 2 design capacity must be stated once');
      assert.equal((html.match(/aria-label="مصادر هذا القسم"/g) || []).length, 6, route.path + ': factual sections must expose their contextual citations');
      assert.match(visibleText, /آخر مراجعة تحريرية شاملة: 2027-01-02/, route.path + ': static source register must expose its editorial review date separately');
      assert.doesNotMatch(html, /<th scope="row">/, route.path + ': unsupported neighborhood distance table must not be rendered');
      assert.doesNotMatch(visibleText, /50–54 كم|55–57 كم/, route.path + ': unsupported neighborhood distance ranges must stay retired');
      assert.match(visibleText, /رسم توضيحي غير مقياسي/, route.path + ': route illustration must be clearly identified as non-navigational');
      assert.doesNotMatch(visibleText, /تصور بصري لفئة SUV/, route.path + ': removed illustrative SUV imagery must not leak into customer copy');
      assert.doesNotMatch(visibleText, /التقرير|تقرير المراجعة/, route.path + ': internal editorial report language must not reach customers');
      assert.match(visibleText, /يراجع محمد سعد تفاصيل الطلب/, route.path + ': owner-led trip allocation must be explained');
      assert.match(visibleText, /حصاد الشركة القابضة للمطارات لعام 2025/, route.path + ': later operational updates must be dated separately from 2024 design data');
      assert.doesNotMatch(visibleText, /24 كيلومترًا|50 كيلومترًا|55 كيلومترًا|67 كيلومترًا|81 كيلومترًا|89 كيلومترًا|202 كيلومترًا/, route.path + ': unsupported fixed point-to-point distances must not be rendered');
    }
    for (const fact of destinationFactMarkers[destinationSlug] || []) {
      assert.ok(visibleText.includes(fact), route.path + ': destination-specific fact is missing: ' + fact);
    }
  }
  if (route.kind === 'destination' && route.path !== '/destinations/') {
    const slug = route.path.split('/')[2];
    const expectedAirports = {
      'alexandria-borg-el-arab-airport': { name: 'مطار الإسكندرية الدولي', iataCode: 'ALY', icaoCode: 'HEAX' },
      'alexandria-cairo-airport': { name: 'مطار القاهرة الدولي', iataCode: 'CAI' },
      'alexandria-sphinx-airport': { name: 'مطار سفنكس الدولي', iataCode: 'SPX' },
      'alexandria-alamein-airport': { name: 'مطار العلمين الدولي', iataCode: 'DBB' },
    };
    if (expectedAirports[slug]) {
      const airport = nodes.find((node) => hasType(node, 'Airport') && node['@id'] === canonical.href + '#airport');
      assert.ok(airport, route.path + ': airport landing page must publish a dedicated Airport entity');
      assert.equal(airport.name, expectedAirports[slug].name, route.path + ': Airport entity name must match the verified destination');
      assert.equal(airport.iataCode, expectedAirports[slug].iataCode, route.path + ': Airport entity must use the current IATA code');
      if (expectedAirports[slug].icaoCode) assert.equal(airport.icaoCode, expectedAirports[slug].icaoCode, route.path + ': Airport entity must use the current ICAO code');
      const service = nodes.find((node) => hasType(node, 'Service') && node['@id'] === canonical.href + '#service');
      assert.equal(service?.areaServed?.['@id'], airport['@id'], route.path + ': transfer Service must reference its Airport entity');
      const page = nodes.find((node) => hasType(node, 'WebPage'));
      assert.equal(page?.about?.['@id'], airport['@id'], route.path + ': WebPage must identify the airport it describes');
      assert.equal(page?.author?.['@id'], `${SITE_ORIGIN}/#organization`, route.path + ': WebPage must identify the publishing organization as author');
    }
    if (slug === 'alexandria-north-coast-marina') {
      const destination = nodes.find((node) => hasType(node, 'TouristDestination') && node['@id'] === canonical.href + '#destination');
      assert.ok(destination, route.path + ': Marina page must publish a TouristDestination entity');
      const service = nodes.find((node) => hasType(node, 'Service') && node['@id'] === canonical.href + '#service');
      assert.equal(service?.areaServed?.['@id'], destination['@id'], route.path + ': transfer Service must reference its TouristDestination entity');
    }
  }
  if (route.path === '/el-alamein-airport/') {
    assert.match(html, /مصادر المعلومات/, 'DBB landing page must expose source references');
    assert.match(html, /href="https?:\/\//, 'DBB landing page must link to at least one source');
    assert.match(html, /مطار العلمين الدولي/, 'DBB landing page must contain airport-specific crawlable content');
    assert.match(html, /عرض سعر/, 'DBB landing page must explain quote-first pricing');
    const dbbAirport = nodes.find((node) => hasType(node, 'Airport') && node['@id'] === canonical.href + '#airport');
    assert.ok(dbbAirport, 'DBB landing page must publish a dedicated Airport entity');
    assert.equal(dbbAirport.name, 'مطار العلمين الدولي', 'DBB Airport entity must use the official airport name');
    assert.equal(dbbAirport.alternateName?.[0], 'مطار الضبعة', 'DBB Airport entity must preserve the Dabaa search alias');
    assert.equal(dbbAirport.iataCode, 'DBB', 'DBB Airport entity must include its IATA code');
    assert.equal(dbbAirport.icaoCode, 'HEAL', 'DBB Airport entity must include its ICAO code');
    const dbbPage = nodes.find((node) => hasType(node, 'WebPage'));
    assert.equal(dbbPage?.about?.['@id'], canonical.href + '#airport', 'DBB information page must identify the airport it describes');
    assert.equal(dbbPage?.mainEntity?.['@id'], canonical.href + '#airport', 'DBB information page mainEntity must be the Airport, not the transfer service');
    const dbbBreadcrumb = nodes.find((node) => hasType(node, 'BreadcrumbList'));
    assert.deepEqual(
      (dbbBreadcrumb?.itemListElement || []).map((item) => item.position),
      [1, 2],
      'DBB breadcrumb must be Home > El Alamein Airport, not nested under company policy'
    );
  }
  if (route.kind !== 'home') {
    assert.ok(nodes.some((node) => hasType(node, 'BreadcrumbList')), route.path + ': BreadcrumbList is required');
  }

  assert.equal(findTags(html, 'meta', 'name', 'robots').length, 0, route.path + ': public landing pages must not carry noindex robots meta');
  const ogImages = findTags(html, 'meta', 'property', 'og:image');
  assert.equal(ogImages.length, 1, route.path + ': exactly one og:image is required');
  const imageUrl = new URL(getAttribute(ogImages[0], 'content'), canonical.origin);
  assert.equal(imageUrl.origin, canonical.origin, route.path + ': OG image must use the canonical site origin');
  const imagePath = imageUrl.pathname.replace(/^\/+/, '');
  assert.ok(existsSync(join(dist, imagePath)), route.path + ': OG image is missing from production output: ' + imagePath);
  if (route.kind === 'destination' && route.path !== '/destinations/') {
    const slug = route.path.split('/')[2];
    assert.equal(imagePath, destinationOgImages[slug], route.path + ': must use its own destination-specific OG image');
    const imageAlt = findTags(html, 'meta', 'property', 'og:image:alt');
    assert.equal(imageAlt.length, 1, route.path + ': exactly one descriptive OG image alt is required');
    assert.ok(getAttribute(imageAlt[0], 'content').trim(), route.path + ': OG image alt must not be empty');
    const twitterImages = findTags(html, 'meta', 'name', 'twitter:image');
    assert.equal(twitterImages.length, 1, route.path + ': exactly one Twitter image is required');
    assert.equal(getAttribute(twitterImages[0], 'content'), getAttribute(ogImages[0], 'content'), route.path + ': Twitter and Open Graph must use the same destination image');
  }
}

const homeCanonical = canonicalByRoute.get('/');
assert.equal(homeCanonical.origin, 'https://alwakeel-limousine.com', 'the verified official custom domain must be the single canonical origin');
const homeHtml = readDistFile('index.html');
const homepageDestinationLinks = [
  '/destinations/alexandria-borg-el-arab-airport/',
  '/destinations/alexandria-cairo-airport/',
  '/destinations/alexandria-sphinx-airport/',
  '/destinations/alexandria-alamein-airport/',
  '/destinations/alexandria-north-coast-marina/',
];
for (const href of homepageDestinationLinks) {
  assert.match(homeHtml, new RegExp('href="' + href.replaceAll('/', '\\/') + '"'), 'Homepage destination card must link directly to its dedicated guide: ' + href);
}
for (const canonical of canonicalByRoute.values()) {
  assert.equal(canonical.origin, homeCanonical.origin, 'All public routes must use one canonical site origin');
}
const sitemap = readDistFile('sitemap.xml');
const sitemapUrls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => new URL(match[1]));
const sitemapPaths = new Set(sitemapUrls.map((url) => url.pathname));
assert.equal(sitemapUrls.length, publicRoutes.length, 'Sitemap must contain every public landing page exactly once');
for (const route of publicRoutes) assert.ok(sitemapPaths.has(route.path), 'Sitemap is missing public route ' + route.path);
for (const url of sitemapUrls) {
  assert.equal(url.origin, homeCanonical.origin, 'Sitemap URLs must use the canonical site origin');
  assert.equal(url.search, '', 'Sitemap URLs must not contain query parameters');
  assert.equal(url.hash, '', 'Sitemap URLs must not contain fragments');
  assert.ok(!['/book/', '/admin/', '/profile/', '/my-bookings/'].includes(url.pathname), 'Private/conversion routes must not be in the sitemap');
}
// Every URL carries the date its page copy last changed. A sitemap without
// lastmod gives Google no reason to re-crawl a page it already skipped, and a
// made-up date is worse than none: the generator writes these from git.
const today = new Date().toISOString().slice(0, 10);
for (const block of sitemap.match(/<url>[\s\S]*?<\/url>/g) || []) {
  const loc = (block.match(/<loc>([^<]+)<\/loc>/) || [])[1];
  const lastmods = block.match(/<lastmod>([^<]+)<\/lastmod>/g) || [];
  assert.equal(lastmods.length, 1, loc + ': exactly one <lastmod> is required');
  const lastmod = lastmods[0].replace(/<\/?lastmod>/g, '');
  assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/, loc + ': <lastmod> must be a W3C date (YYYY-MM-DD)');
  assert.ok(!Number.isNaN(Date.parse(lastmod + 'T00:00:00Z')), loc + ': <lastmod> must be a real calendar date');
  assert.ok(lastmod <= today, loc + ': <lastmod> must not be in the future (' + lastmod + ')');
}
const redirects = readDistFile('_redirects');
assert.match(redirects, /^\/el-alamein-airport\/?\s+\/destinations\/alexandria-alamein-airport\/\s+301$/m, 'Legacy Alamein URL must permanently redirect to the canonical destination guide');
const robotsTxt = readDistFile('robots.txt');
assert.match(robotsTxt, /^User-agent:\s*\*/m, 'robots.txt must declare the global crawler policy');
assert.match(robotsTxt, /^Allow:\s*\/$/m, 'Global crawler policy must allow public pages');
assert.doesNotMatch(robotsTxt, /^User-agent:\s*(?:GPTBot|OAI-SearchBot|ChatGPT-User|Google-Extended|PerplexityBot|ClaudeBot)\s*\nDisallow:\s*\/\s*$/im, 'robots.txt must not block major AI crawlers from the public site');
const escapedOrigin = homeCanonical.origin.replaceAll('.', String.raw`\.`);
assert.match(robotsTxt, new RegExp(String.raw`^Sitemap:\s*${escapedOrigin}/sitemap\.xml$`, 'm'), 'robots.txt sitemap URL must match the canonical origin');

const bookingHtml = readDistFile('book/index.html');
assert.match(bookingHtml, /<meta\s+name=["']robots["']\s+content=["']noindex,follow["']/i, 'Booking form must be noindex,follow');

// The install share link is the card customers post to WhatsApp and Facebook.
// Those crawlers never run JavaScript, so everything they show must already be
// in this document, and the image they fetch must exist in the deployment.
const installHtml = readDistFile('install/index.html');
const installUrl = homeCanonical.origin + '/install/';
const installImageUrl = homeCanonical.origin + INSTALL_SHARE_IMAGE_PATH;
const metaContent = (html, attribute, name) => {
  const tags = findTags(html, 'meta', attribute, name);
  assert.equal(tags.length, 1, 'install page: exactly one ' + attribute + '="' + name + '" is required');
  return getAttribute(tags[0], 'content');
};
assert.equal(metaContent(installHtml, 'property', 'og:title'), INSTALL_SHARE_TITLE, 'install page og:title must be the install card title');
assert.equal(metaContent(installHtml, 'property', 'og:description'), INSTALL_SHARE_DESCRIPTION, 'install page og:description must be the install card description');
assert.equal(metaContent(installHtml, 'property', 'og:url'), installUrl, 'install page og:url must be its own address');
assert.equal(metaContent(installHtml, 'property', 'og:image'), installImageUrl, 'install page og:image must be the install card image');
assert.equal(metaContent(installHtml, 'property', 'og:image:width'), String(INSTALL_SHARE_IMAGE_WIDTH), 'install page og:image:width must match the card');
assert.equal(metaContent(installHtml, 'property', 'og:image:height'), String(INSTALL_SHARE_IMAGE_HEIGHT), 'install page og:image:height must match the card');
assert.equal(metaContent(installHtml, 'property', 'og:image:alt'), INSTALL_SHARE_IMAGE_ALT, 'install page og:image:alt must describe the card');
assert.equal(metaContent(installHtml, 'name', 'twitter:card'), 'summary_large_image', 'install page must use a large Twitter card');
assert.equal(metaContent(installHtml, 'name', 'twitter:image'), installImageUrl, 'install page twitter:image must be the install card image');
assert.match(installHtml, new RegExp('<title>' + INSTALL_PAGE_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</title>'), 'install page must carry its own title with the one brand suffix');
assert.match(installHtml, /<meta\s+name=["']robots["']\s+content=["']noindex,follow["']/i, 'install page must be noindex,follow');
assert.match(installHtml, new RegExp('<link\\s+rel=["\']canonical["\']\\s+href=["\']' + publishedOriginPattern + '/install/["\']', 'i'), 'install page must be self-canonical');
const installImageFile = INSTALL_SHARE_IMAGE_PATH.replace(/^\/+/, '');
assert.ok(existsSync(join(dist, installImageFile)), 'install share image is missing from the deployment: ' + installImageFile);
const installImageBytes = readFileSync(join(dist, installImageFile)).length;
assert.ok(installImageBytes > 20 * 1024, 'install share image looks empty: ' + installImageBytes + ' bytes');
assert.ok(installImageBytes < 300 * 1024, 'install share image must stay under 300 KB so WhatsApp renders it: ' + installImageBytes + ' bytes');
assert.ok(!/<loc>[^<]*\/install\/?<\/loc>/.test(readDistFile('sitemap.xml')), 'install page must stay out of the sitemap');
for (const slug of ['admin', 'profile', 'my-bookings']) {
  const privateHtml = readDistFile(slug + '/index.html');
  assert.match(privateHtml, /<meta\s+name=["']robots["']\s+content=["']noindex,nofollow["']/i, slug + ' must be noindex,nofollow before JavaScript');
}
const headers = readDistFile('_headers');
assert.match(headers, /\/assets\/\*[\s\S]*?Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/i, 'Hashed Vite assets must use immutable long-lived caching');
for (const extension of ['webp', 'png', 'jpg', 'svg', 'mp4']) {
  assert.match(headers, new RegExp(String.raw`\/\*\.${extension}[\s\S]*?Cache-Control:\s*public,\s*max-age=2592000`, 'i'), 'Public .' + extension + ' assets must have an explicit cache lifetime');
}
assert.match(
  homeHtml,
  /<link[^>]*rel=["']preload["'][^>]*as=["']font["'][^>]*href=["']\/fonts\/cairo-arabic\.woff2["']/i,
  'The Cairo face must be preloaded from this origin'
);
assert.doesNotMatch(
  homeHtml,
  /fonts\.googleapis\.com|fonts\.gstatic\.com/i,
  'No page may depend on a third-party font host: the fonts are served from this origin'
);
assert.doesNotMatch(homeHtml, /splash-reveal\.mp4|aw-splash-video|aw-startup-splash/i, 'Removed splash video and overlay must not appear in production HTML');
for (const route of ['/admin', '/admin/*', '/profile', '/profile/*', '/my-bookings', '/my-bookings/*', '/book', '/book/*']) {
  assert.ok(headers.includes(route), 'Cloudflare _headers is missing private route rule ' + route);
  const start = headers.indexOf(route);
  const nextRule = headers.indexOf('\n/', start + route.length);
  const block = headers.slice(start, nextRule === -1 ? headers.length : nextRule);
  assert.match(block, /X-Robots-Tag:\s*noindex/i, route + ' must send an X-Robots-Tag noindex header');
}
for (const route of ['/install', '/install/*']) {
  assert.ok(headers.includes(route), 'Cloudflare _headers is missing the install share route rule ' + route);
  const start = headers.indexOf(route);
  const nextRule = headers.indexOf('\n/', start + route.length);
  const block = headers.slice(start, nextRule === -1 ? headers.length : nextRule);
  assert.match(block, /X-Robots-Tag:\s*noindex/i, route + ' must send an X-Robots-Tag noindex header');
}
// The suffix is only one brand if it is the brand the interface approved. Read
// the interface name from its source, so renaming it in one place fails here
// instead of shipping two brands.
const companyInfoSource = readFileSync(join(process.cwd(), 'src/lib/companyInfo.ts'), 'utf8');
const approvedShortName = companyInfoSource.match(/COMPANY_SHORT_NAME_AR\s*=\s*'([^']+)'/);
assert.ok(approvedShortName, 'src/lib/companyInfo.ts must define COMPANY_SHORT_NAME_AR');
assert.equal(
  approvedShortName[1],
  COMPANY_BRAND_AR,
  'the one title suffix must use COMPANY_SHORT_NAME_AR from src/lib/companyInfo.ts'
);
assert.ok(
  INSTALL_PAGE_TITLE.endsWith(TITLE_SUFFIX_AR),
  'the install page title must end with the one brand suffix'
);

console.log('SEO production artifact verification passed: all ' + publicRoutes.length + ' public routes, unique metadata, canonical URLs, airport coverage schema, JSON-LD page identity, breadcrumbs, OG images, sitemap, robots, and private-route noindex guards.');
