import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN } from '../config/site-origin.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const files = {
  booking: read('src/lib/bookingEngine.ts'),
  faq: read('src/components/FAQSection.tsx'),
  categories: read('src/data/serviceCategoriesContent.ts'),
  editorial: read('src/data/serviceCategoryEditorial.ts'),
  categoryRegistry: read('src/data/serviceCategoryRegistry.ts'),
  seo: read('src/data/seoCatalog.ts'),
  policies: read('src/data/companyPageContent.ts'),
  app: read('src/App.tsx'),
  routes: read('src/lib/appRoutes.ts'),
  vite: read('vite.config.ts'),
  html: read('index.html'),
  bookingModal: read('src/components/BookingModal.tsx'),
  services: read('src/components/ServicesSection.tsx'),
  categoryPage: read('src/components/ServiceCategoryPage.tsx'),
  airportRoutes: read('src/data/airportRoutes.ts'),
  destinations: read('src/components/DestinationsSection.tsx'),
  destinationPages: read('src/data/destinationPages.ts'),
  factLedger: read('docs/AIRPORT_FACT_LEDGER_AR.md'),
  sitemapConfig: read('config/sitemap-pages.mjs'),
  objections: read('src/data/objectionFaqs.ts'),
  brandMark: read('public/brand-mark.svg'),
  companyInfo: read('src/lib/companyInfo.ts'),
  footer: read('src/components/Footer.tsx'),
  contact: read('src/components/ContactSection.tsx'),
  serviceFaqs: read('src/data/serviceFaqs.ts'),
};

const failures = [];
const requireText = (file, text, label) => {
  if (!files[file].includes(text)) failures.push(`Missing required ${label} in ${file}`);
};
const forbidText = (file, text, label) => {
  if (files[file].includes(text)) failures.push(`Obsolete or conflicting ${label} remains in ${file}`);
};
/**
 * Forbid a claim unless every line that carries it is a denial or a question.
 * The site asks "هل فيه وقت انتظار مجاني؟" and answers that none is published;
 * that question must not read as an offer.
 */
const forbidClaim = (file, pattern, label) => {
  const lines = files[file].split('\n');
  const offending = lines.filter((line) => pattern.test(line) && !/لا توجد|لا يوجد|غير متاح|؟/.test(line));
  if (offending.length) failures.push(`Unapproved ${label} in ${file}: ${offending[0].trim().slice(0, 90)}`);
};
const COPY_FILES = ['categories', 'destinationPages', 'policies', 'faq', 'objections', 'serviceFaqs'];

// Keep canonical SEO identity aligned with the approved production domain. The
// origin itself lives in config/site-origin.mjs; the catalog and the static
// shell must both read that one value instead of carrying their own copy.
const APPROVED_SITE_ORIGIN = 'https://alwakeel-limousine.com';
if (!/^https:\/\/[a-z0-9.-]+$/.test(SITE_ORIGIN)) {
  failures.push('config/site-origin.mjs must hold a bare https origin with no trailing slash');
}
if (SITE_ORIGIN !== APPROVED_SITE_ORIGIN) {
  failures.push('config/site-origin.mjs must match the owner-approved Cloudflare Pages production origin');
}
requireText('seo', 'DEFAULT_PUBLIC_SITE_URL = SITE_ORIGIN', 'catalog reading the shared production origin');
requireText('seo', "logo: `${origin}/brand-mark.svg`", 'official crawlable logo in the organization entity');
requireText('seo', 'streetAddress: COMPANY_ADDRESS_STREET_AR', 'single-source company street address in structured data');
requireText('seo', 'addressLocality: COMPANY_CITY_AR', 'single-source company locality in structured data');
requireText('brandMark', '<svg', 'public brand mark asset used by structured data');
requireText('companyInfo', "https://www.linkedin.com/company/al-wakeel-limousine/", 'verified official LinkedIn company profile');
requireText('companyInfo', "شركة الوكيل لخدمات الليموزين والنقل السياحى", 'verified Arabic legal company name');
for (const [key, email] of [
  ['general', 'info@alwakeel-limousine.com'],
  ['booking', 'booking@alwakeel-limousine.com'],
  ['customerCare', 'customer-care@alwakeel-limousine.com'],
  ['reservations', 'reservations@alwakeel-limousine.com'],
]) {
  requireText('companyInfo', `${key}: '${email}'`, `shared company contact email (${key})`);
}
requireText('seo', 'email: COMPANY_EMAILS.general', 'organization email from the shared identity source');
for (const [contactType, key] of [
  ['general inquiries', 'general'],
  ['booking', 'booking'],
  ['customer support', 'customerCare'],
  ['reservations', 'reservations'],
]) {
  requireText('seo', `contactType: '${contactType}'`, `structured contact point (${contactType})`);
  requireText('seo', `email: COMPANY_EMAILS.${key}`, `structured contact email reference (${contactType})`);
}
requireText('seo', 'sameAs: [COMPANY_LINKEDIN_URL]', 'official LinkedIn identity link in organization schema');
requireText('seo', 'legalName: COMPANY_LEGAL_NAME_AR', 'verified legal company name in organization schema');
requireText('companyInfo', "29 شارع الإقبال – برج طه", 'historical company address retained as a former location');
forbidText('companyInfo', 'COMPANY_ADDRESS_HISTORY_NOTICE_AR', 'unused public historical-address notice export');
requireText('seo', "name: 'Previous business address (historical; not current)'", 'previous address explicitly labeled as historical in structured data');
forbidText('footer', '29 شارع الإقبال', 'historical address must remain absent from the customer-facing footer');
forbidText('contact', '29 شارع الإقبال', 'historical address must remain absent from the customer-facing contact section');
forbidText('footer', 'برج طه', 'historical address must remain absent from the customer-facing footer');
forbidText('contact', 'برج طه', 'historical address must remain absent from the customer-facing contact section');
requireText('html', `href="${SITE_ORIGIN}/"`, 'static production canonical origin');
requireText('html', `content="${SITE_ORIGIN}/"`, 'static production Open Graph origin');

// Keep customer-facing capacity statements aligned with the booking engine.
requireText('booking', 'const sedanEligible = pax <= 3 && bags <= 3;', 'sedan capacity rule');
requireText('booking', '(pax <= 3 && bags <= 4) ||\n    (pax === 4 && bags <= 3) ||\n    (pax === 5 && bags <= 1)', 'Premium capacity matrix');
requireText('booking', 'const miniVanEligible = pax <= 4 && bags <= 5;', 'Mini Van capacity matrix');
requireText('booking', 'pax > 10 || bags > 10', 'maximum Van capacity boundary');
requireText('faq', '4 ركاب مع حتى 3 حقائب', 'four-passenger Premium maximum-bag limit');
requireText('categories', '4 ركاب مع حتى 3 حقائب', 'category page Premium maximum-bag limit');
requireText('categories', "staticSeoParagraphsAr: SERVICE_CATEGORY_STATIC_COPY['", 'category pages referencing the canonical prerendered content source');
requireText('editorial', 'SERVICE_CATEGORY_STATIC_COPY: Record<ServiceCategorySlug, string[]>', 'dedicated editorial copy catalog');
requireText('editorial', 'SERVICE_CATEGORY_EDITORIAL_METADATA: Record<ServiceCategorySlug', 'canonical category SEO and social metadata catalog');
requireText('seo', "import { SERVICE_CATEGORY_EDITORIAL_METADATA } from './serviceCategoryEditorial';", 'SEO catalog consuming canonical editorial metadata');
requireText('seo', '...SERVICE_CATEGORY_EDITORIAL_METADATA[slug]', 'SEO entries derived from canonical editorial metadata');
const editorialMetadataSection = files.editorial.split('export const SERVICE_CATEGORY_EDITORIAL_METADATA')[1] || '';
for (const slug of ['sedan-comfort', 'premium', 'mini-van', 'mini-van-premium', 'van']) {
  const keyPattern = new RegExp("^\\s*['\\\"]?" + slug + "['\\\"]?:\\s*\\{", 'm');
  if (!keyPattern.test(editorialMetadataSection)) failures.push('Missing canonical SEO/social metadata for service category: ' + slug);
}
forbidText('seo', 'const SERVICE_SEO_METADATA:', 'duplicate category SEO metadata inside the SEO catalog');
forbidText('seo', "'sedan-comfort': {\n    seoTitle:", 'hard-coded category metadata duplicated in the SEO catalog');
requireText('categoryRegistry', 'SERVICE_CATEGORY_REGISTRY: Record<ServiceCategorySlug, ServiceCategoryIdentity>', 'single category identity registry');
forbidText('seo', 'staticContent:', 'duplicate category editorial copy inside the SEO metadata catalog');
requireText('categories', "{ passengersAr: '3 ركاب أو أقل', luggageAr: 'حتى 5 حقائب' }", 'Mini Van capacity row with explicit maximum');
requireText('categories', "{ passengersAr: '4 ركاب', luggageAr: 'حتى 5 حقائب' }", 'four-passenger Mini Van capacity row');
requireText('categories', "{ passengersAr: '5 ركاب', luggageAr: 'حتى حقيبة واحدة' }", 'five-passenger maximum one-bag row');
forbidText('faq', '4 ركاب مع 1–3 حقائب', 'Premium capacity wording that incorrectly excludes zero bags');
forbidText('categories', '4 ركاب مع 1–3 حقائب', 'Premium capacity wording that incorrectly excludes zero bags');
forbidText('categories', "{ passengersAr: '5 ركاب', luggageAr: 'حقيبة واحدة' }", 'Premium Mini Van wording that implies exactly one bag');
requireText('faq', '4 ركاب مع حتى 3 حقائب', 'Premium maximum bag count without a false minimum');
requireText('categories', '4 ركاب مع حتى 3 حقائب', 'Premium maximum bag count without a false minimum');

// Capacity is shown as one row per approved combination, not as an "or" sentence.
requireText('services', 'CategoryCapacity', 'capacity block on the homepage category cards');
requireText('categoryPage', 'capacityInlineTextAr', 'capacity line on the category page');

// The same category FAQ catalog must feed the visible page, prerendered HTML, and JSON-LD.
requireText('vite', "import { SERVICE_CATEGORY_STATIC_COPY } from './src/data/serviceCategoryEditorial.ts';", 'prerender consuming the canonical editorial source');
requireText('vite', 'const paragraphs = SERVICE_CATEGORY_STATIC_COPY[slug]', 'prerendered category copy from the canonical editorial catalog');
requireText('vite', 'const categoryFaqs = SERVICE_FAQ_ITEMS[slug];', 'canonical FAQ source for static category content');
requireText('vite', 'faq.questionAr', 'Arabic FAQ question mapping in static category content');
requireText('vite', 'faq.answerAr', 'Arabic FAQ answer mapping in static category content');
requireText('vite', 'buildServiceCategorySchemaGraph(slug, siteOrigin, faqs)', 'FAQ schema built from the shared category FAQ data');
requireText('categoryPage', 'spec.geoFaqItems.map((qa)', 'visible category FAQ rendering from the shared FAQ catalog');
for (const slug of ['sedan-comfort', 'premium', 'mini-van', 'mini-van-premium', 'van']) {
  if (!files.serviceFaqs.includes(`'${slug}': withObjections(`)) {
    failures.push(`Missing canonical FAQ content for service category: ${slug}`);
  }
}
// Customers buy a category, not a model: no model name may appear in the copy
// the customer reads. The internal fleet map stays the only place with names.
for (const [file, label] of [
  ['faq', 'FAQ'],
  ['categories', 'service category pages'],
  ['seo', 'SEO catalog'],
  ['policies', 'company pages'],
  ['bookingModal', 'booking form'],
]) {
  for (const model of ['Toyota Hiace', 'Soueast S07', 'Mitsubishi Xpander', 'Kia Carnival', 'Hyundai Elantra']) {
    forbidText(file, model, `${model} model name in customer copy (${label})`);
  }
}
requireText('faq', 'تصل سعة فئة Van إلى 10 ركاب و10 حقائب', 'Van capacity statement without a model name');
requireText('policies', 'ليس إعلانًا تلقائيًا عن توافر السيارة أو تثبيت موعد التنفيذ', 'booking confirmation distinction');


// El Alamein International Airport (DBB) must remain selectable and quote-first.
requireText('booking', "canonical: 'el-alamein-airport'", 'DBB location alias');
requireText('booking', "id: 'el-alamein-airport', labelAr: 'مطار العلمين الدولي (DBB)', isAirport: true", 'DBB quick-booking option');
requireText('bookingModal', 'const AIRPORT_LOCATION_OPTIONS = STANDARD_JOURNEY_LOCATIONS.filter((location) => location.isAirport)', 'canonical airport dropdown in the full booking form');
requireText('services', "from '../data/airportRoutes'", 'shared airport-route catalog import on homepage');
requireText('categoryPage', "from '../data/airportRoutes'", 'shared airport-route catalog import on category pages');
requireText('airportRoutes', "id: 'el-alamein-airport'", 'DBB airport-transfer route selector');
requireText('airportRoutes', "destination: 'مطار العلمين الدولي (DBB)'", 'DBB airport-transfer destination');
requireText('destinations', "id: 'dest-alamein-airport'", 'DBB destination card');
requireText('faq', 'مطار العلمين الدولي (DBB)', 'DBB coverage FAQ');
requireText('categories', 'مطار العلمين الدولي (DBB)', 'DBB service-category content');
requireText('seo', "iataCode: 'DBB', icaoCode: 'HEAL'", 'DBB airport entity in structured data');
requireText('policies', "'el-alamein-airport':", 'dedicated DBB landing page content');
// The app's address tables live in one module now (src/lib/appRoutes.ts); the
// DBB page keeps its own address there, and '/' + slug builds the route.
requireText('routes', "'el-alamein-airport': true", 'dedicated DBB landing page route');
// The page metadata moved to the shared catalog; the DBB page keeps its own
// title there, and vite.config.ts reads it from that one map.
requireText('seo', "'el-alamein-airport': { title: withTitleSuffix(", 'dedicated DBB SEO metadata');
requireText('booking', "'dbb'", 'DBB airport code alias');
forbidText('booking', 'route-alex-alamein', 'unapproved fixed price for DBB route');

// Prevent old copy from silently returning.
forbidText('faq', 'Mercedes-Benz S-Class 2026', 'retired Luxury category claim');
forbidText('faq', 'Toyota Hiace M55 2026', 'outdated Hiace model year');
forbidText('categories', '0–5 حقائب', 'overbroad Mini Van capacity statement');
forbidText('categories', 'كحد أقصى كحد أقصى', 'duplicated capacity wording');
forbidText('booking', 'حجز وتأكيد سريع عبر واتساب', 'automatic-confirmation implication');

// Copy rules the company set: no child seats, no free waiting, no
// airport-to-airport promise. These are product rules, not style preferences.
for (const file of COPY_FILES) {
  forbidText(file, 'كرسي أطفال', 'child-seat offer');
  forbidText(file, 'كراسي أطفال', 'child-seat offer');
  forbidText(file, 'مقعد أطفال', 'child-seat offer');
  forbidText(file, 'child seat', 'child-seat offer');
  forbidClaim(file, /انتظار مجاني|وقت انتظار مجانية|مجانًا|مجانا/, 'free-waiting claim');
  forbidClaim(file, /مطار إلى مطار|مطار لمطار|من مطار إلى مطار/, 'airport-to-airport promise');
}

// Every destination guide must retain at least 20 independently numbered
// facts in the reviewed evidence ledger. This prevents content edits from
// quietly weakening the source standard while keeping the prose readable.
const destinationEvidenceRequirements = [
  'alexandria-borg-el-arab-airport',
  'alexandria-cairo-airport',
  'alexandria-sphinx-airport',
  'alexandria-alamein-airport',
  'alexandria-north-coast-marina',
  'alexandria-cairo-city',
];
const factLedgerSections = files.factLedger.split(/^## /m).slice(1);
for (const slug of destinationEvidenceRequirements) {
  const section = factLedgerSections.find((part) => part.includes(`/destinations/${slug}/`));
  const factCount = section ? (section.match(/^\|\s*\d+\s*\|/gm) || []).length : 0;
  if (factCount < 20) {
    failures.push(`Destination evidence ledger for ${slug} has ${factCount} numbered facts; at least 20 are required.`);
  }
}
const sitemapArray = (name) => {
  const start = files.sitemapConfig.indexOf(`const ${name} = [`);
  const end = files.sitemapConfig.indexOf('];', start);
  return start >= 0 && end > start ? files.sitemapConfig.slice(start, end) : '';
};
const requireSitemapPaths = (block, paths, label) => {
  for (const path of paths) {
    if (!block.includes(`'${path}'`)) failures.push(`Missing ${label} sitemap dependency: ${path}`);
  }
};
requireSitemapPaths(sitemapArray('HOME_SOURCES'), [
  'src/data/serviceCategoriesContent.ts',
  'src/data/destinationPages.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
], 'home');
requireSitemapPaths(sitemapArray('SERVICE_PAGE_SOURCES'), [
  'src/data/serviceCategoryRegistry.ts',
  'src/data/serviceCategoryStaticCopy.ts',
  'src/data/objectionFaqs.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
], 'service page');
requireSitemapPaths(sitemapArray('COMPANY_PAGE_SOURCES'), [
  'src/data/seoCatalog.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'config/site-origin.mjs',
], 'company page');
requireSitemapPaths(sitemapArray('DESTINATION_PAGE_SOURCES'), [
  'src/data/seoCatalog.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
], 'destination page');
const sectionCall = (route, nextRoute) => {
  const start = files.sitemapConfig.indexOf(`sectionPage('${route}'`);
  const end = nextRoute
    ? files.sitemapConfig.indexOf(`sectionPage('${nextRoute}'`, start + 1)
    : files.sitemapConfig.lastIndexOf('];');
  return start >= 0 && end > start ? files.sitemapConfig.slice(start, end) : '';
};
requireSitemapPaths(sectionCall('/airport-transfers/', '/services/'), [
  'src/data/serviceCategoryRegistry.ts',
  'src/data/serviceCategoriesContent.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
], 'airport-transfer section');
requireSitemapPaths(sectionCall('/services/', '/daily-rental/'), [
  'src/data/serviceCategoryRegistry.ts',
  'src/data/serviceCategoriesContent.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
], 'services section');
requireSitemapPaths(sectionCall('/daily-rental/', '/contact/'), [
  'src/lib/bookingEngine.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
], 'daily-rental section');
requireSitemapPaths(sectionCall('/contact/'), [
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
], 'contact section');

for (const [needle, label] of [
  ['NewsID=2817', 'latest Cairo Airport 2026 annual operating statistics source'],
  ['NewsID=2816', 'Egyptian passport-card procedure source'],
  ['NewsID=1691', 'Sphinx 2026 regional-route snapshot source'],
  ['NewsID=1683', 'Alamein 2026 passenger and terminal update source'],
  ['2026-12-31', 'year-end official source review date'],
]) {
  requireText('destinationPages', needle, label);
}

if (failures.length) {
  console.error('Content consistency verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Content consistency verification passed: booking rules, category copy, FAQs, SEO copy, and confirmation policy are aligned.');
