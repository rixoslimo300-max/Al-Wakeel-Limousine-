import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const files = {
  booking: read('src/lib/bookingEngine.ts'),
  faq: read('src/components/FAQSection.tsx'),
  categories: read('src/data/serviceCategoriesContent.ts'),
  seo: read('src/data/seoCatalog.ts'),
  policies: read('src/data/companyPageContent.ts'),
  app: read('src/App.tsx'),
  vite: read('vite.config.ts'),
  html: read('index.html'),
  bookingModal: read('src/components/BookingModal.tsx'),
  services: read('src/components/ServicesSection.tsx'),
  categoryPage: read('src/components/ServiceCategoryPage.tsx'),
  airportRoutes: read('src/data/airportRoutes.ts'),
  destinations: read('src/components/DestinationsSection.tsx'),
};

const failures = [];
const requireText = (file, text, label) => {
  if (!files[file].includes(text)) failures.push(`Missing required ${label} in ${file}`);
};
const forbidText = (file, text, label) => {
  if (files[file].includes(text)) failures.push(`Obsolete or conflicting ${label} remains in ${file}`);
};

// Keep canonical SEO identity aligned with the approved production domain.
requireText('seo', "DEFAULT_PUBLIC_SITE_URL = 'https://al-wakeel-limousine.pages.dev'", 'approved production origin');
requireText('html', 'href="https://al-wakeel-limousine.pages.dev/"', 'static production canonical origin');
requireText('html', 'content="https://al-wakeel-limousine.pages.dev/"', 'static production Open Graph origin');
forbidText('seo', 'https://al-wakeel-limousine.pages.dev', 'non-approved canonical origin');
forbidText('html', 'https://al-wakeel-limousine.pages.dev', 'non-approved static SEO origin');

// Keep customer-facing capacity statements aligned with the booking engine.
requireText('booking', 'const sedanEligible = pax <= 3 && bags <= 3;', 'sedan capacity rule');
requireText('booking', '(pax <= 3 && bags <= 4) ||\n    (pax === 4 && bags <= 3) ||\n    (pax === 5 && bags <= 1)', 'Premium capacity matrix');
requireText('booking', '(pax <= 3 && bags === 5) || (pax === 5 && bags <= 1)', 'Mini Van capacity matrix');
requireText('booking', 'pax > 10 || bags > 10', 'maximum Van capacity boundary');
requireText('faq', '4 ركاب مع 1–3 حقائب', 'four-passenger Premium exception');
requireText('categories', '4 ركاب مع 1–3 حقائب', 'category page Premium exception');
requireText('seo', '4 ركاب مع 1–3 حقائب', 'SEO Premium exception');
requireText('categories', '3 ركاب أو أقل مع 5 حقائب، أو 5 ركاب مع 0–1 حقيبة', 'Mini Van capacity summary');
requireText('faq', 'Toyota Hiace M55 2027', 'current Van representative model year');
requireText('policies', 'ليس إعلانًا تلقائيًا عن توافر السيارة أو تثبيت موعد التنفيذ', 'booking confirmation distinction');


// El Alamein International Airport (DBB) must remain selectable and quote-first.
requireText('booking', "canonical: 'el-alamein-airport'", 'DBB location alias');
requireText('booking', "id: 'el-alamein-airport', labelAr: 'مطار العلمين الدولي (DBB)', isAirport: true", 'DBB quick-booking option');
requireText('bookingModal', "'مطار العلمين الدولي (DBB)'", 'DBB full booking form option');
requireText('services', "from '../data/airportRoutes'", 'shared airport-route catalog import on homepage');
requireText('categoryPage', "from '../data/airportRoutes'", 'shared airport-route catalog import on category pages');
requireText('airportRoutes', "id: 'el-alamein-airport'", 'DBB airport-transfer route selector');
requireText('airportRoutes', "destination: 'مطار العلمين الدولي (DBB)'", 'DBB airport-transfer destination');
requireText('destinations', "id: 'dest-alamein-airport'", 'DBB destination card');
requireText('faq', 'مطار العلمين الدولي (DBB)', 'DBB coverage FAQ');
requireText('categories', 'مطار العلمين الدولي (DBB)', 'DBB service-category content');
requireText('seo', "iataCode: 'DBB', icaoCode: 'HEAL'", 'DBB airport entity in structured data');
requireText('policies', "'el-alamein-airport':", 'dedicated DBB landing page content');
requireText('app', "'/el-alamein-airport': 'el-alamein-airport'", 'dedicated DBB landing page route');
requireText('vite', "'el-alamein-airport': { title:", 'dedicated DBB SEO metadata');
requireText('booking', "'dbb'", 'DBB airport code alias');
forbidText('booking', 'route-alex-alamein', 'unapproved fixed price for DBB route');

// Prevent old copy from silently returning.
forbidText('faq', 'Mercedes-Benz S-Class 2026', 'retired Luxury category claim');
forbidText('faq', 'Toyota Hiace M55 2026', 'outdated Hiace model year');
forbidText('categories', '0–5 حقائب', 'overbroad Mini Van capacity statement');
forbidText('categories', 'كحد أقصى كحد أقصى', 'duplicated capacity wording');
forbidText('booking', 'حجز وتأكيد سريع عبر واتساب', 'automatic-confirmation implication');

if (failures.length) {
  console.error('Content consistency verification failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Content consistency verification passed: booking rules, category copy, FAQs, SEO copy, and confirmation policy are aligned.');
