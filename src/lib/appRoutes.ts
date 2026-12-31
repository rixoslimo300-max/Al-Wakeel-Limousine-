/**
 * One place that answers "which screen does this address belong to".
 *
 * The first render and the browser's back/forward buttons used to answer that
 * question separately, and the back button only knew about company pages: a
 * visitor who left a menu page, opened something else and pressed back got the
 * home screen while the address still named the menu page. Both paths read the
 * same tables now.
 */
import type { CompanyPageSlug } from '../data/companyPageContent';
import {
  DESTINATION_HUB_PATH,
  parseDestinationSlugFromLocation,
  type DestinationPageSlug,
} from '../data/destinationPages';
import { parseServiceSlugFromLocation, type ServiceCategorySlug } from '../data/seoCatalog';

export type AppTab =
  | 'home'
  | 'airport-transfers'
  | 'services'
  | 'daily-rental-page'
  | 'contact-page'
  | CompanyPageSlug
  | 'profile'
  | 'my-bookings'
  | 'admin';

/** Menu entries that are pages of their own: tab name -> address. */
const MENU_ROUTE_PATHS: Record<string, string> = {
  'airport-transfers': '/airport-transfers',
  services: '/services',
  'daily-rental-page': '/daily-rental',
  'contact-page': '/contact',
};

/** Every company page, keyed by slug. A new slug fails the build until it is added. */
const COMPANY_PAGE_SLUGS: Record<CompanyPageSlug, true> = {
  about: true,
  vision: true,
  'privacy-policy': true,
  'company-policy': true,
  'el-alamein-airport': true,
  'booking-confirmation': true,
  'pricing-quotes': true,
  'service-category': true,
  'passengers-luggage': true,
  'schedule-pickup': true,
  'changes-cancellation': true,
  'waiting-emergencies': true,
  payment: true,
  'customer-responsibilities': true,
  'communication-complaints': true,
  'terms-updates': true,
  'service-etiquette': true,
};

const COMPANY_PAGE_PATH_LIST = Object.keys(COMPANY_PAGE_SLUGS) as CompanyPageSlug[];

/** Address -> company page slug. */
export const COMPANY_PAGE_PATHS: Record<string, CompanyPageSlug> = Object.fromEntries(
  COMPANY_PAGE_PATH_LIST.map((slug) => ['/' + slug, slug])
);

/** Every screen that has its own address, by tab name. */
export const ROUTE_PATHS: Record<string, string> = {
  ...MENU_ROUTE_PATHS,
  ...Object.fromEntries(COMPANY_PAGE_PATH_LIST.map((slug) => [slug, '/' + slug])),
  profile: '/profile',
  'my-bookings': '/my-bookings',
  admin: '/admin',
};

export const COMPANY_PAGE_TABS = new Set<string>(COMPANY_PAGE_PATH_LIST);
export const SECTION_PAGE_TABS = new Set<string>(Object.keys(MENU_ROUTE_PATHS));

const PATH_TABS: Record<string, AppTab> = Object.fromEntries(
  Object.entries(ROUTE_PATHS).map(([tab, path]) => [path, tab as AppTab])
);

/** `/about/` and `/about` are the same address to this app. */
export function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

/**
 * The screen an address belongs to. Anything the app does not serve falls back
 * to the home screen, which is the owner's choice for a wrong or unknown link.
 */
export function getTabFromPath(pathname: string): AppTab {
  const path = normalizePath(pathname);
  return PATH_TABS[path] ?? 'home';
}

export interface AppRoute {
  tab: AppTab;
  categorySlug: ServiceCategorySlug | null;
  destinationSlug: DestinationPageSlug | null;
  destinationsHubOpen: boolean;
}

/** Everything the app reads out of an address, in one pass. */
export function resolveRoute(pathname: string, search = '', hash = ''): AppRoute {
  return {
    tab: getTabFromPath(pathname),
    categorySlug: parseServiceSlugFromLocation(pathname, search, hash),
    destinationSlug: parseDestinationSlugFromLocation(pathname),
    destinationsHubOpen: normalizePath(pathname) === DESTINATION_HUB_PATH,
  };
}
