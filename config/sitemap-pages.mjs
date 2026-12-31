import { SITE_ORIGIN } from './site-origin.mjs';

/**
 * The public pages of the site, the files whose content feeds each one, and the
 * crawl hints that go into /sitemap.xml.
 *
 * `sourcePaths` is what scripts/generate-sitemap.mjs reads with `git log -1` to
 * write a real <lastmod>: the date of the last commit that touched a file
 * carrying that page's copy. Nothing here invents a date, and a page nobody has
 * edited keeps the date of its last real change.
 *
 * Order matters only for the file: it is the order the URLs appear in the
 * sitemap, kept as it has always been so a diff shows just the dates.
 */

export { SITE_ORIGIN };

const HOME_SOURCES = [
  // Static SEO HTML and metadata are assembled here during prerendering.
  'vite.config.ts',
  'index.html',
  'src/data/seoCatalog.ts',
  'src/data/serviceCategoryRegistry.ts',
  'src/data/serviceCategoriesContent.ts',
  'src/data/destinationPages.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
  'src/components/Hero.tsx',
  'src/components/ServicesSection.tsx',
  'src/components/ServiceCategoriesEditorial.tsx',
  'src/components/AirportTransfersEditorial.tsx',
  'src/components/DailyRentalSection.tsx',
  'src/components/DestinationsSection.tsx',
  'src/components/WhyAlWakeelSection.tsx',
  'src/components/ContactSection.tsx',
  'src/components/FAQSection.tsx',
];

const SERVICE_PAGE_SOURCES = [
  'vite.config.ts',
  'src/data/seoCatalog.ts',
  'src/data/serviceCategoryRegistry.ts',
  'src/data/serviceCategoriesContent.ts',
  'src/data/serviceFaqs.ts',
  // These are transitive inputs to the category's visible and prerendered copy.
  'src/data/serviceCategoryStaticCopy.ts',
  'src/data/objectionFaqs.ts',
  'src/data/airportRoutes.ts',
  'src/lib/bookingEngine.ts',
  'src/lib/routeDisplayPrice.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
  'src/components/ServiceCategoryPage.tsx',
];

const COMPANY_PAGE_SOURCES = [
  'vite.config.ts',
  'src/data/companyPageContent.ts',
  'src/data/seoCatalog.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'config/site-origin.mjs',
  'src/components/CompanyPage.tsx',
];

const DESTINATION_PAGE_SOURCES = [
  'vite.config.ts',
  'src/data/destinationPages.ts',
  'src/data/destinationSchema.ts',
  'src/data/seoCatalog.ts',
  'src/lib/companyInfo.ts',
  'src/lib/companyContact.ts',
  'shared/pricing-fares.js',
  'config/site-origin.mjs',
  'src/components/DestinationPage.tsx',
];

/** The copy of a menu section page lives in vite.config.ts (noscript) and in the component that renders it. */
const sectionPage = (path, priority, components, dependencies = []) => ({
  path,
  changefreq: 'monthly',
  priority,
  sourcePaths: [
    'vite.config.ts',
    'src/components/SectionPage.tsx',
    'src/data/seoCatalog.ts',
    'config/site-origin.mjs',
    ...components,
    ...dependencies,
  ],
});

export const SITEMAP_PAGES = [
  { path: '/', changefreq: 'weekly', priority: '1.0', sourcePaths: HOME_SOURCES },
  ...[
    'sedan-comfort',
    'premium',
    'mini-van',
    'mini-van-premium',
    'van',
  ].map((slug) => ({
    path: '/services/' + slug + '/',
    changefreq: 'weekly',
    priority: '0.9',
    sourcePaths: SERVICE_PAGE_SOURCES,
  })),
  ...[
    ['about', 'monthly', '0.6'],
    ['vision', 'monthly', '0.5'],
    ['privacy-policy', 'yearly', '0.3'],
    ['company-policy', 'monthly', '0.5'],
    ['booking-confirmation', 'yearly', '0.3'],
    ['pricing-quotes', 'monthly', '0.5'],
    ['service-category', 'monthly', '0.5'],
    ['passengers-luggage', 'monthly', '0.4'],
    ['schedule-pickup', 'monthly', '0.4'],
    ['changes-cancellation', 'monthly', '0.4'],
    ['waiting-emergencies', 'monthly', '0.3'],
    ['payment', 'monthly', '0.4'],
    ['customer-responsibilities', 'monthly', '0.3'],
    ['communication-complaints', 'monthly', '0.4'],
    ['terms-updates', 'yearly', '0.3'],
  ].map(([slug, changefreq, priority]) => ({
    path: '/' + slug + '/',
    changefreq,
    priority,
    sourcePaths: COMPANY_PAGE_SOURCES,
  })),
  {
    path: '/destinations/',
    sourcePaths: [...DESTINATION_PAGE_SOURCES, 'src/components/DestinationsSection.tsx'],
  },
  ...[
    'alexandria-borg-el-arab-airport',
    'alexandria-cairo-airport',
    'alexandria-sphinx-airport',
    'alexandria-north-coast-marina',
    'alexandria-cairo-city',
    'alexandria-alamein-airport',
  ].map((slug) => ({
    path: '/destinations/' + slug + '/',
    sourcePaths: DESTINATION_PAGE_SOURCES,
  })),
  sectionPage('/airport-transfers/', '0.8', [
    'src/components/AirportTransfersEditorial.tsx',
    'src/components/ServicesSection.tsx',
  ], [
    'src/data/serviceCategoryRegistry.ts',
    'src/data/serviceCategoriesContent.ts',
    'src/data/airportRoutes.ts',
    'src/lib/bookingEngine.ts',
    'src/lib/routeDisplayPrice.ts',
    'src/lib/companyInfo.ts',
    'src/lib/companyContact.ts',
    'shared/pricing-fares.js',
  ]),
  sectionPage('/services/', '0.8', [
    'src/components/ServiceCategoriesEditorial.tsx',
    'src/components/ServicesSection.tsx',
  ], [
    'src/data/serviceCategoryRegistry.ts',
    'src/data/serviceCategoriesContent.ts',
    'src/data/airportRoutes.ts',
    'src/lib/bookingEngine.ts',
    'src/lib/routeDisplayPrice.ts',
    'src/lib/companyInfo.ts',
    'src/lib/companyContact.ts',
    'shared/pricing-fares.js',
  ]),
  sectionPage('/daily-rental/', '0.8', ['src/components/DailyRentalSection.tsx'], [
    'src/lib/bookingEngine.ts',
    'src/lib/companyContact.ts',
    'shared/pricing-fares.js',
  ]),
  sectionPage('/contact/', '0.8', ['src/components/ContactSection.tsx'], [
    'src/lib/companyInfo.ts',
    'src/lib/companyContact.ts',
  ]),
];
