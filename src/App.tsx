import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import type { AirportTransferSelection } from './components/ServicesSection';


import type { BookingFlowMode } from './components/BookingModal';
import { setUpdateHold } from './lib/appUpdate';
import { OfflineIndicator } from './components/OfflineIndicator';
import { NotificationProvider } from './contexts/NotificationContext';
import { BookingModalErrorBoundary, BookingModalChunkReady } from './components/BookingModalErrorBoundary';
import { DeferredSection } from './components/DeferredSection';

// Push listeners and onboarding are useful after sign-in, not for the first paint.
// Keep their code out of the guest entry bundle and mount them once the page is idle.
const LazyPushForegroundListener = React.lazy(() =>
  import('./components/PushNotificationControl').then((mod) => ({ default: mod.PushForegroundListener }))
);
const LazyPushNotificationControlGate = React.lazy(() =>
  import('./components/PushNotificationControlGate').then((mod) => ({ default: mod.PushNotificationControlGate }))
);

const LazyCustomerBookings = React.lazy(() =>
  import('./components/CustomerBookings').then((mod) => ({ default: mod.CustomerBookings }))
);
const LazyAdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard').then((mod) => ({ default: mod.AdminDashboard }))
);
const LazyCompanyPage = React.lazy(() =>
  import('./components/CompanyPage').then((mod) => ({ default: mod.CompanyPage }))
);
const LazyCustomerProfilePage = React.lazy(() =>
  import('./components/CustomerProfilePage').then((mod) => ({ default: mod.CustomerProfilePage }))
);



import { SectionPage } from './components/SectionPage';



import { WhatsAppFab } from './components/WhatsAppFab';
import type { CompanyPageSlug } from './components/CompanyPage';
import { Service, Vehicle, PricingRule, ServiceCategoryKey } from './types';
import { initialServices, initialVehicles, initialPricingRules } from './data/mockData';
import { extractStructuredRouteRules } from './data/bookingCatalog';
import type { DailyRentalPackageId } from './data/bookingCatalog';
import { parsePricingRule, parsePricingRules } from './lib/pricingRuleParser';
import { getPricingAuthorityMessage, resolveCustomerPricingRules, type PricingAuthority } from './lib/catalogAuthority';
import {
  DESTINATION_HUB_PATH,
  getDestinationPath,
  type DestinationPageSlug,
} from './data/destinationPages';
import {
  ServiceCategorySlug,
  getServiceCategoryPath,
} from './data/seoCatalog';
import {
  COMPANY_PAGE_TABS,
  ROUTE_PATHS,
  SECTION_PAGE_TABS,
  normalizePath,
  resolveRoute,
  type AppRoute,
} from './lib/appRoutes';
import { syncMyBookingsSeo, syncPageSeoAndSchema } from './lib/seoAndShare';
import { isInstallLinkRequested, isInstallPagePath, withoutInstallLinkParam } from './lib/installLink';



const LazyDestinationPage = React.lazy(() =>
  import('./components/DestinationPage').then((mod) => ({ default: mod.DestinationPage }))
);
const LazyDestinationsHubPage = React.lazy(() =>
  import('./components/DestinationPage').then((mod) => ({ default: mod.DestinationsHubPage }))
);
const LazyServiceCategoryPage = React.lazy(() =>
  import('./components/ServiceCategoryPage').then((mod) => ({
    default: mod.ServiceCategoryPage,
  }))
);

const LazyInstallLanding = React.lazy(() =>
  import('./components/InstallLanding').then((mod) => ({
    default: mod.InstallLanding,
  }))
);

// Below-the-fold sections are split into independent chunks and are not
// requested until the visitor approaches them. Vite's static SEO documents
// remain unchanged; this affects only when the interactive UI is downloaded.
const LazyServicesSection = React.lazy(() =>
  import('./components/ServicesSection').then((mod) => ({ default: mod.ServicesSection }))
);
const LazyDailyRentalSection = React.lazy(() =>
  import('./components/DailyRentalSection').then((mod) => ({ default: mod.DailyRentalSection }))
);
const LazyWhyAlWakeelSection = React.lazy(() =>
  import('./components/WhyAlWakeelSection').then((mod) => ({ default: mod.WhyAlWakeelSection }))
);
const LazyDestinationsSection = React.lazy(() =>
  import('./components/DestinationsSection').then((mod) => ({ default: mod.DestinationsSection }))
);
const LazyContactSection = React.lazy(() =>
  import('./components/ContactSection').then((mod) => ({ default: mod.ContactSection }))
);
const LazyAirportTransfersEditorial = React.lazy(() =>
  import('./components/AirportTransfersEditorial').then((mod) => ({ default: mod.AirportTransfersEditorial }))
);
const LazyServiceCategoriesEditorial = React.lazy(() =>
  import('./components/ServiceCategoriesEditorial').then((mod) => ({ default: mod.ServiceCategoriesEditorial }))
);
const LazyFAQSection = React.lazy(() =>
  import('./components/FAQSection').then((mod) => ({ default: mod.FAQSection }))
);
const LazyFooter = React.lazy(() =>
  import('./components/Footer').then((mod) => ({ default: mod.Footer }))
);

const LazyBookingModal = React.lazy(() =>
  import('./components/BookingModal').then((mod) => ({
    default: mod.BookingModal,
  }))
);

function readInitialRoute(): AppRoute {
  if (typeof window === 'undefined') {
    return { tab: 'home', categorySlug: null, destinationSlug: null, destinationsHubOpen: false };
  }
  return resolveRoute(window.location.pathname, window.location.search, window.location.hash);
}

const CATALOG_CACHE_KEY = 'alwakeel_catalog_cache_v3';

interface CatalogCache {
  services: Service[];
  vehicles: Vehicle[];
  pricingRules: PricingRule[];
  timestamp: number;
}

function readCatalogCache(): CatalogCache | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CatalogCache> & { pricingRules?: unknown };
    const pricingRules = parsePricingRules(parsed.pricingRules);
    if (
      !Array.isArray(parsed.services) ||
      !parsed.services.length ||
      !Array.isArray(parsed.pricingRules) ||
      !parsed.pricingRules.length
    ) return null;
    return {
      services: parsed.services,
      vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
      pricingRules: pricingRules.length ? pricingRules : initialPricingRules,
      timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : 0,
    };
  } catch {
    return null;
  }
}

function writeCatalogCache(services: Service[], vehicles: Vehicle[], pricingRules: PricingRule[]) {
  try {
    const payload: CatalogCache = {
      services,
      vehicles,
      pricingRules,
      timestamp: Date.now(),
    };
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [initialRoute] = useState<AppRoute>(readInitialRoute);
  const [activeTab, setActiveTab] = useState<string>(initialRoute.tab);
  const [activeCategorySlug, setActiveCategorySlug] = useState<ServiceCategorySlug | null>(initialRoute.categorySlug);
  const isStandaloneBookingPage = typeof window !== 'undefined' && normalizePath(window.location.pathname) === '/book';
  const [destinationsHubOpen, setDestinationsHubOpen] = useState<boolean>(initialRoute.destinationsHubOpen);
  const [activeDestinationSlug, setActiveDestinationSlug] = useState<DestinationPageSlug | null>(initialRoute.destinationSlug);
  const [isBookingOpen, setIsBookingOpen] = useState<boolean>(isStandaloneBookingPage);
  const [pushServicesReady, setPushServicesReady] = useState(false);
  const [inlineExpanded, setInlineExpanded] = useState<boolean>(false);
  const [hasMountedBooking, setHasMountedBooking] = useState<boolean>(isStandaloneBookingPage);
  const bookingSectionRef = useRef<HTMLElement | null>(null);

  // `/?install=1` and the share address `/install/` open the install card
  // (see src/lib/installLink.ts).
  const [installCardOpen, setInstallCardOpen] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      (isInstallLinkRequested(window.location.search) || isInstallPagePath(window.location.pathname))
  );
  const closeInstallCard = useCallback(() => {
    setInstallCardOpen(false);
    // On the share address the customer continues on the site itself; on the
    // home address only the install parameter is removed.
    const nextAddress = isInstallPagePath(window.location.pathname)
      ? '/' + window.location.hash
      : withoutInstallLinkParam(window.location.pathname, window.location.search, window.location.hash);
    window.history.replaceState(window.history.state, '', nextAddress);
  }, []);

  // The booking form is below the hero and is not needed to paint the first screen.
  // Mount its lazy chunk only as the customer approaches the form, or immediately
  // when a booking route/action explicitly requires it.
  useEffect(() => {
    if (hasMountedBooking || isStandaloneBookingPage) return;
    const target = bookingSectionRef.current;
    if (!target) return;
    if (typeof IntersectionObserver === 'undefined') {
      setHasMountedBooking(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setHasMountedBooking(true);
        observer.disconnect();
      }
    }, { rootMargin: '150px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMountedBooking, isStandaloneBookingPage]);

  useEffect(() => {
    let cancelled = false;
    let idleHandle: number | undefined;
    let fallbackHandle: number | undefined;

    const enableAfterLoad = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(
          () => { if (!cancelled) setPushServicesReady(true); },
          { timeout: 1800 }
        );
      } else {
        fallbackHandle = window.setTimeout(
          () => { if (!cancelled) setPushServicesReady(true); },
          1200
        );
      }
    };

    if (document.readyState === 'complete') enableAfterLoad();
    else window.addEventListener('load', enableAfterLoad, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('load', enableAfterLoad);
      if (idleHandle !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleHandle);
      }
      if (fallbackHandle !== undefined) window.clearTimeout(fallbackHandle);
    };
  }, []);

  const [bookingMode, setBookingMode] = useState<BookingFlowMode>('transfer');
  const [preselectedDailyPackageId, setPreselectedDailyPackageId] = useState<DailyRentalPackageId | null>(null);

  const [preselectedOrigin, setPreselectedOrigin] = useState<string | null>(null);
  const [preselectedDestination, setPreselectedDestination] = useState<string | null>(null);
  const [preselectedOriginCity, setPreselectedOriginCity] = useState<string | null>(null);
  const [preselectedDestinationCity, setPreselectedDestinationCity] = useState<string | null>(null);
  const [preselectedDate, setPreselectedDate] = useState<string | null>(null);
  const [preselectedTime, setPreselectedTime] = useState<string | null>(null);
  const [preselectedPassengers, setPreselectedPassengers] = useState<number | null>(null);
  const [preselectedLuggage, setPreselectedLuggage] = useState<number | null>(null);
  const [preselectedCategory, setPreselectedCategory] = useState<ServiceCategoryKey | null>(null);
  const [bookingOpenNonce, setBookingOpenNonce] = useState<number>(0);

  const cached = readCatalogCache();
  const [services, setServices] = useState<Service[]>(cached?.services || initialServices);
  const [vehicles, setVehicles] = useState<Vehicle[]>(cached?.vehicles || initialVehicles);
  const [pricingRules, setPricingRules] = useState<PricingRule[]>(
    extractStructuredRouteRules(cached?.pricingRules || initialPricingRules)
  );
  const [pricingAuthority, setPricingAuthority] = useState<PricingAuthority>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'fallback' : 'verifying'
  );
  const customerPricingRules = useMemo(
    () => resolveCustomerPricingRules(pricingAuthority, pricingRules, initialPricingRules),
    [pricingAuthority, pricingRules]
  );
  const pricingAuthorityMessage = getPricingAuthorityMessage(pricingAuthority);
  // The catalogue notice used to float over the bottom of the screen, on top of
  // the hero buttons and the category cards. It now sits in the page flow under
  // the header, can be closed, clears itself after a few seconds and stays out
  // of the way while the booking form is open.
  const [dismissedPricingNotice, setDismissedPricingNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!pricingAuthorityMessage) return;
    const timer = window.setTimeout(() => setDismissedPricingNotice(pricingAuthorityMessage), 15000);
    return () => window.clearTimeout(timer);
  }, [pricingAuthorityMessage]);
  const showPricingNotice =
    Boolean(pricingAuthorityMessage) &&
    pricingAuthorityMessage !== dismissedPricingNotice &&
    !isBookingOpen &&
    !isStandaloneBookingPage;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      // The same reader the first render uses: a menu page, a company page, a
      // destination guide or a service category comes back as itself instead of
      // dropping the visitor on the home screen.
      const route = resolveRoute(window.location.pathname, window.location.search, window.location.hash);
      setActiveCategorySlug(route.categorySlug);
      setActiveDestinationSlug(route.destinationSlug);
      setDestinationsHubOpen(route.destinationsHubOpen);
      setActiveTab(route.tab);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const routeRobotsMeta = document.head.querySelector(
      'meta[name="robots"][data-aw-route-robots="true"]'
    ) as HTMLMetaElement | null;

    if (isStandaloneBookingPage) {
      const robotsMeta = routeRobotsMeta || document.createElement('meta');
      robotsMeta.name = 'robots';
      robotsMeta.content = 'noindex,follow';
      robotsMeta.dataset.awRouteRobots = 'true';
      if (!robotsMeta.parentNode) document.head.appendChild(robotsMeta);
      return;
    }

    const isPrivateRoute = ['admin', 'profile', 'my-bookings'].includes(activeTab);
    if (isPrivateRoute) {
      const robotsMeta = routeRobotsMeta || document.createElement('meta');
      robotsMeta.name = 'robots';
      robotsMeta.content = 'noindex,nofollow';
      robotsMeta.dataset.awRouteRobots = 'true';
      if (!robotsMeta.parentNode) document.head.appendChild(robotsMeta);
      if (activeTab === 'my-bookings') syncMyBookingsSeo();
      return;
    }

    routeRobotsMeta?.remove();

    // CompanyPage owns its route-specific title, description, canonical, social
    // metadata and WebPage/Breadcrumb schema. Do not reset these to the homepage.
    if (COMPANY_PAGE_TABS.has(activeTab)) return;
    // A destination landing page owns its own metadata for the same reason.
    if (activeDestinationSlug || destinationsHubOpen) return;
    // So does a menu page: it sets its own title, canonical and schema.
    if (SECTION_PAGE_TABS.has(activeTab)) return;
    // The install card is a page of its own and sets its own title and description.
    if (installCardOpen) return;

    syncPageSeoAndSchema(activeTab === 'home' ? activeCategorySlug : null);
  }, [activeTab, activeCategorySlug, activeDestinationSlug, destinationsHubOpen, isStandaloneBookingPage, installCardOpen]);

  useEffect(() => {
    if (isBookingOpen) setHasMountedBooking(true);
  }, [isBookingOpen]);

  // The retired /faq address redirects to /#faq, and any shared hash link has to
  // land on its section instead of the top of the page. The sections mount after
  // the first render, so keep looking for a moment instead of giving up.
  useEffect(() => {
    if (typeof window === 'undefined' || isStandaloneBookingPage) return;
    const hashTarget = window.location.hash.replace(/^#/, '').replace(/\/+$/, '');
    if (!hashTarget || hashTarget.includes('/')) return;
    let attempts = 0;
    const land = () => {
      const element = document.getElementById(hashTarget);
      if (element) {
        element.scrollIntoView({ behavior: 'auto', block: 'start' });
        return;
      }
      attempts += 1;
      if (attempts < 25) window.setTimeout(land, 80);
    };
    land();
    // Only the address the page was opened with matters for this landing.
  }, [isStandaloneBookingPage]);

  // A deploy installs itself in the background, and the swap waits until the app
  // has been out of sight for a while (src/lib/appUpdate.ts). What is still held
  // back beyond that is work in progress: a booking form the customer is filling
  // in, or the admin panel. Typed booking data survives until they close the form
  // themselves.
  useEffect(() => {
    setUpdateHold(
      () => isBookingOpen || inlineExpanded || window.location.pathname.startsWith('/admin'),
    );
  }, [isBookingOpen, inlineExpanded, activeTab, activeCategorySlug, activeDestinationSlug, destinationsHubOpen]);

  // A booking the worker did not accept waits in the local queue; this is the
  // "next visit" half of the retry, plus the moment the browser comes back.
  // Keep the recovery path, but do not compete with the first screen: load it
  // after the page load event and an idle opportunity. A restored connection
  // still flushes immediately, and later reconnects can retry after a failure.
  useEffect(() => {
    let cancelled = false;
    let flushInFlight = false;
    let idleHandle: number | undefined;
    let fallbackHandle: number | undefined;
    const cancelScheduledFlush = () => {
      if (idleHandle !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleHandle);
        idleHandle = undefined;
      }
      if (fallbackHandle !== undefined) {
        window.clearTimeout(fallbackHandle);
        fallbackHandle = undefined;
      }
    };
    const flush = () => {
      if (cancelled || flushInFlight || !navigator.onLine) return;
      cancelScheduledFlush();
      flushInFlight = true;
      void import('./lib/pendingBookings')
        .then((mod) => mod.flushPendingBookings())
        .catch(() => undefined)
        .finally(() => { flushInFlight = false; });
    };
    const scheduleFlush = () => {
      if (cancelled || flushInFlight || idleHandle !== undefined || fallbackHandle !== undefined || !navigator.onLine) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(flush, { timeout: 5000 });
      } else {
        fallbackHandle = window.setTimeout(flush, 3500);
      }
    };
    if (document.readyState === 'complete') scheduleFlush();
    else window.addEventListener('load', scheduleFlush, { once: true });
    window.addEventListener('online', flush);
    return () => {
      cancelled = true;
      window.removeEventListener('load', scheduleFlush);
      window.removeEventListener('online', flush);
      cancelScheduledFlush();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    let idleHandle: number | undefined;
    const latestCatalog = {
      services: cached?.services || initialServices,
      vehicles: cached?.vehicles || initialVehicles,
      pricingRules: extractStructuredRouteRules(cached?.pricingRules || initialPricingRules),
    };

    const handleOffline = () => {
      setPricingAuthority('fallback');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
    }

    const startLiveCatalogSync = async () => {
      try {
        const {
          db,
          collection,
          onSnapshot,
          isOfflineOrNetworkError,
        } = await import('./lib/firebaseFirestore');
        if (cancelled) return;

        const handleSyncError = (slice: 'services' | 'vehicles' | 'pricing') => (error: unknown) => {
          if (slice === 'pricing') setPricingAuthority('fallback');
          if (isOfflineOrNetworkError(error)) {
            console.warn('Operating with cached/local catalog data because Firestore is unreachable.');
          } else {
            console.warn('Fallback to local catalog data:', error);
          }
        };

        unsubscribers.push(
          onSnapshot(
            collection(db, 'services'),
            { includeMetadataChanges: true },
            (servicesSnapshot) => {
              if (cancelled) return;
              let nextServices = initialServices;
              if (!servicesSnapshot.empty) {
                const loaded: Service[] = [];
                servicesSnapshot.forEach((d) => loaded.push({ id: d.id, ...(d.data() as Omit<Service, 'id'>) }));
                const mergedDefaults = initialServices.map((def) => {
                  const existing = loaded.find((l) => l.id === def.id);
                  return existing ? { ...def, ...existing } : def;
                });
                const extraFirestore = loaded.filter(
                  (item) => !initialServices.some((def) => def.id === item.id)
                );
                nextServices = [...mergedDefaults, ...extraFirestore];
              }
              latestCatalog.services = nextServices;
              setServices(nextServices);
              writeCatalogCache(
                latestCatalog.services,
                latestCatalog.vehicles,
                latestCatalog.pricingRules
              );
            },
            handleSyncError('services')
          )
        );

        unsubscribers.push(
          onSnapshot(
            collection(db, 'vehicles'),
            { includeMetadataChanges: true },
            (vehiclesSnapshot) => {
              if (cancelled) return;
              let nextVehicles = initialVehicles;
              if (!vehiclesSnapshot.empty) {
                const loaded: Vehicle[] = [];
                vehiclesSnapshot.forEach((d) => loaded.push({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }));
                if (loaded.length > 0) nextVehicles = loaded;
              }
              latestCatalog.vehicles = nextVehicles;
              setVehicles(nextVehicles);
              writeCatalogCache(
                latestCatalog.services,
                latestCatalog.vehicles,
                latestCatalog.pricingRules
              );
            },
            handleSyncError('vehicles')
          )
        );

        unsubscribers.push(
          onSnapshot(
            collection(db, 'pricingRules'),
            { includeMetadataChanges: true },
            (rulesSnapshot) => {
              if (cancelled) return;
              const loadedRules: PricingRule[] = [];
              let rejectedPricingRuleCount = 0;
              rulesSnapshot.forEach((d) => {
                const parsedRule = parsePricingRule(d.data(), d.id);
                if (parsedRule) loadedRules.push(parsedRule);
                else rejectedPricingRuleCount += 1;
              });
              if (rejectedPricingRuleCount > 0) {
                console.warn(`[catalog] Ignored ${rejectedPricingRuleCount} malformed pricing rule document(s).`);
              }
              const structuredLoaded = loadedRules.filter((r) => Boolean(r.origin && r.destination));
              const nextRules =
                structuredLoaded.length === 0 ? initialPricingRules : structuredLoaded;
              if (rulesSnapshot.metadata.fromCache) {
                // Preserve cached rules for the next cache write/admin view, but do
                // not expose them as a confirmed customer fare source.
                if (structuredLoaded.length > 0) latestCatalog.pricingRules = structuredLoaded;
                setPricingAuthority(navigator.onLine ? 'verifying' : 'fallback');
              } else {
                latestCatalog.pricingRules = nextRules;
                setPricingRules(nextRules);
                setPricingAuthority(structuredLoaded.length > 0 ? 'server' : 'fallback');
              }
              writeCatalogCache(
                latestCatalog.services,
                latestCatalog.vehicles,
                latestCatalog.pricingRules
              );
            },
            handleSyncError('pricing')
          )
        );
      } catch (error) {
        setPricingAuthority('fallback');
        console.warn('Fallback to local catalog data:', error);
      }
    };

    // Nothing on the first screen needs Firestore, and its SDK chunk is about
    // 165 KB on the wire. Starting the live catalog sync at mount put that
    // download in front of the hero image and the entry bundle. Start it once
    // the page has loaded and the browser is idle instead; the pricing
    // authority notice already tells the visitor the live fares are being
    // verified in the meantime.
    const beginLiveSync = () => {
      if (cancelled) return;
      void startLiveCatalogSync();
    };

    // The homepage is immediately usable from its local catalog snapshot.
    // Start the live Firestore listener on first interaction, or after a short
    // post-load grace period for visitors who do not interact right away.
    // Server-authoritative pricing and catalog listeners remain unchanged.
    let syncScheduled = false;
    let fallbackHandle: number | undefined;
    const scheduleLiveSync = () => {
      if (cancelled || syncScheduled) return;
      syncScheduled = true;
      window.removeEventListener('pointerdown', scheduleLiveSync);
      window.removeEventListener('touchstart', scheduleLiveSync);
      window.removeEventListener('keydown', scheduleLiveSync);
      window.removeEventListener('scroll', scheduleLiveSync);
      if (fallbackHandle !== undefined) window.clearTimeout(fallbackHandle);
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(beginLiveSync, { timeout: 1200 });
      } else {
        idleHandle = window.setTimeout(beginLiveSync, 0);
      }
    };

    const armFallback = () => {
      if (cancelled || syncScheduled) return;
      fallbackHandle = window.setTimeout(scheduleLiveSync, 5000);
    };

    window.addEventListener('pointerdown', scheduleLiveSync, { once: true, passive: true });
    window.addEventListener('touchstart', scheduleLiveSync, { once: true, passive: true });
    window.addEventListener('keydown', scheduleLiveSync, { once: true });
    window.addEventListener('scroll', scheduleLiveSync, { once: true, passive: true });

    if (document.readyState === 'complete') {
      armFallback();
    } else {
      window.addEventListener('load', armFallback, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', armFallback);
      window.removeEventListener('pointerdown', scheduleLiveSync);
      window.removeEventListener('touchstart', scheduleLiveSync);
      window.removeEventListener('keydown', scheduleLiveSync);
      window.removeEventListener('scroll', scheduleLiveSync);
      if (fallbackHandle !== undefined) window.clearTimeout(fallbackHandle);
      if (idleHandle !== undefined) {
        if (typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle);
        }
        window.clearTimeout(idleHandle);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
      }
      unsubscribers.forEach((unsub) => unsub());
    };
  }, []);

  const handleOpenCategoryPage = (slug: ServiceCategorySlug) => {
    setActiveTab('home');
    setActiveCategorySlug(slug);
    if (typeof window !== 'undefined') {
      const targetPath = getServiceCategoryPath(slug);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ categorySlug: slug }, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // The home page carries the form itself, so «احجز» lifts that same form over
  // the page instead of mounting a second copy of it.
  const showsInlineBookingForm =
    !isStandaloneBookingPage &&
    activeTab === 'home' &&
    !activeCategorySlug &&
    !activeDestinationSlug &&
    !destinationsHubOpen &&
    !isBookingOpen;

  const presentBooking = () => {
    if (showsInlineBookingForm) {
      setHasMountedBooking(true);
      setInlineExpanded(true);
      return;
    }
    // A destination/service page may be the first interaction before the
    // deferred booking modal has mounted. Mount it before opening the dialog.
    setHasMountedBooking(true);
    setIsBookingOpen(true);
  };

  const handleOpenBooking = () => {
    setBookingMode('transfer');
    setPreselectedDailyPackageId(null);
    setPreselectedOrigin(null);
    setPreselectedDestination(null);
    setPreselectedOriginCity(null);
    setPreselectedDestinationCity(null);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setPreselectedPassengers(null);
    setPreselectedLuggage(null);
    setPreselectedCategory(null);
    setBookingOpenNonce((n) => n + 1);
    presentBooking();
  };

  const handleOpenAirportTransfer = (selection: AirportTransferSelection) => {
    setBookingMode('transfer');
    setPreselectedDailyPackageId(null);
    setPreselectedOrigin(selection.origin);
    setPreselectedDestination(selection.destination);
    setPreselectedOriginCity(null);
    setPreselectedDestinationCity(null);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setPreselectedPassengers(null);
    setPreselectedCategory(selection.category);
    setBookingOpenNonce((n) => n + 1);
    presentBooking();
  };

  const handleOpenDailyRental = (packageId: DailyRentalPackageId) => {
    setBookingMode('daily_rental');
    setPreselectedDailyPackageId(packageId);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setBookingOpenNonce((n) => n + 1);
    presentBooking();
  };

  const handleOpenBookingWithDestination = (origin: string, destination: string) => {
    setBookingMode('transfer');
    setPreselectedDailyPackageId(null);
    setPreselectedOrigin(origin);
    setPreselectedDestination(destination);
    setPreselectedOriginCity(null);
    setPreselectedDestinationCity(null);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setPreselectedPassengers(null);
    setPreselectedLuggage(null);
    setPreselectedCategory(null);
    setBookingOpenNonce((n) => n + 1);
    presentBooking();
  };

  const handleOpenBookingWithCategory = (
    category: ServiceCategoryKey | null,
    presetRoute?: { origin: string; destination: string }
  ) => {
    setBookingMode('transfer');
    setPreselectedDailyPackageId(null);
    setPreselectedOrigin(presetRoute ? presetRoute.origin : null);
    setPreselectedDestination(presetRoute ? presetRoute.destination : null);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setPreselectedPassengers(null);
    setPreselectedCategory(category);
    setBookingOpenNonce((n) => n + 1);
    presentBooking();
  };

  const handlePricingRulesUpdated = (updated: PricingRule[]) => {
    setPricingRules(updated);
    setPricingAuthority(typeof navigator !== 'undefined' && navigator.onLine ? 'verifying' : 'fallback');
    writeCatalogCache(services, vehicles, updated);
  };

  const handleNavigateSection = (
    target:
      | 'home'
      | 'services'
      | 'daily-rental'
      | 'fleet'
      | 'why-al-wakeel'
      | 'faq'
      | 'contact'
      | 'contact-footer'
      | 'about'
      | 'vision'
      | 'privacy-policy'
      | 'company-policy'
      | 'profile'
      | 'my-bookings'
      | 'admin'
  ) => {
    setInlineExpanded(false);
    // A destination page or the destinations hub is its own screen: leaving it
    // has to close it, or the URL says one thing while the screen shows another
    // and every menu link looks like it does nothing.
    setDestinationsHubOpen(false);
    setActiveDestinationSlug(null);
    if (COMPANY_PAGE_TABS.has(target) || target === 'profile' || target === 'my-bookings' || target === 'admin') {
      setActiveCategorySlug(null);
      setActiveTab(target);
      const path = ROUTE_PATHS[target];
      if (path && typeof window !== 'undefined' && window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const wasDifferentView = activeTab !== 'home' || activeCategorySlug !== null;
    setActiveCategorySlug(null);
    setActiveTab('home');

    if (typeof window !== 'undefined' && (window.location.pathname !== '/' || window.location.search)) {
      window.history.pushState({}, '', '/');
    }

    const scrollTarget = (attempt = 0) => {
      if (target === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const element = document.getElementById(target === 'fleet' ? 'services' : target);
      if (element) {
        // Section and image dimensions are reserved in the layout, so one
        // scroll is enough. Avoid a post-scroll geometry read that forces
        // synchronous layout on the main thread.
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      // The section may not be mounted yet when another screen was on top of
      // it, so keep asking for a few frames instead of silently doing nothing.
      if (attempt < 8) setTimeout(() => scrollTarget(attempt + 1), 60);
    };

    // A destinations screen, a company page or a service page all have to be
    // replaced by the home sections before the scroll can land on one.
    const needsSettle = wasDifferentView || destinationsHubOpen || Boolean(activeDestinationSlug);
    if (needsSettle) {
      setTimeout(() => scrollTarget(), 90);
    } else {
      scrollTarget();
    }
  };

  /** Menu entries open their own page instead of scrolling the home sections. */
  const handleNavigatePage = (page: 'home' | 'airport-transfers' | 'services' | 'daily-rental-page' | 'contact-page') => {
    setInlineExpanded(false);
    setDestinationsHubOpen(false);
    setActiveDestinationSlug(null);
    setActiveCategorySlug(null);
    setActiveTab(page);
    const path = ROUTE_PATHS[page] ?? '/';
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** The destinations hub: its own screen and its own address. */
  const handleOpenDestinationsHub = () => {
    setInlineExpanded(false);
    setActiveTab('home');
    setActiveCategorySlug(null);
    setActiveDestinationSlug(null);
    setDestinationsHubOpen(true);
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') !== DESTINATION_HUB_PATH) {
      window.history.pushState({}, '', `${DESTINATION_HUB_PATH}/`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** One destination page, reached from the menu or the footer. */
  const handleOpenDestinationPage = (slug: DestinationPageSlug) => {
    setInlineExpanded(false);
    setActiveTab('home');
    setActiveCategorySlug(null);
    setDestinationsHubOpen(false);
    setActiveDestinationSlug(slug);
    const path = `${getDestinationPath(slug)}/`;
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // One set of props for the one form, wherever it is shown.
  const bookingFormProps = {
    pricingRules: customerPricingRules,
    initialBookingMode: bookingMode,
    preselectedDailyPackageId,
    preselectedOrigin,
    preselectedDestination,
    preselectedOriginCity,
    preselectedDestinationCity,
    preselectedDate,
    preselectedTime,
    preselectedPassengers,
    preselectedLuggage,
    preselectedCategory,
    openTriggerNonce: bookingOpenNonce,
    onBookingSubmitted: () => {
      setActiveTab('my-bookings');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };

  return (
    <NotificationProvider>
      {/* Push is not needed to paint or book. Load its listeners after the first
          page load/idle window; authenticated users still receive foreground
          updates and onboarding as soon as this deferred boundary mounts. */}
      {pushServicesReady && (
        <Suspense fallback={null}>
          <LazyPushForegroundListener />
          <LazyPushNotificationControlGate suppressOnboarding={isBookingOpen} />
        </Suspense>
      )}
      <div className="aw-app-shell min-h-screen bg-[#171717] text-[#F6F5F1] selection:bg-[#C9A96B] selection:text-[#171717]" dir="rtl">
        {!isStandaloneBookingPage && (
          <a
            href="#main-content"
            style={{
              position: 'fixed',
              top: '1rem',
              left: '1rem',
              right: 'auto',
              zIndex: 200,
              display: 'block',
              transform: 'translateY(-200%)',
              width: 'fit-content',
              maxWidth: 'calc(100vw - 2rem)',
              pointerEvents: 'none',
              background: '#C9A96B',
              color: '#171717',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              fontWeight: 700,
            }}
            onFocus={(event) => {
              event.currentTarget.style.transform = 'translateY(0)';
              event.currentTarget.style.pointerEvents = 'auto';
            }}
            onBlur={(event) => {
              event.currentTarget.style.transform = 'translateY(-200%)';
              event.currentTarget.style.pointerEvents = 'none';
            }}
            onClick={(event) => {
              event.preventDefault();
              const focusMainContent = () => {
                const mainContent = document.getElementById('main-content');
                if (!mainContent) return false;
                mainContent.scrollIntoView({ block: 'start' });
                mainContent.focus({ preventScroll: true });
                return true;
              };

              // Destination and service pages are lazy-loaded. If the link is
              // activated while their Suspense boundary is still loading,
              // wait for the real main landmark instead of silently doing nothing.
              if (!focusMainContent()) {
                const observer = new MutationObserver(() => {
                  if (focusMainContent()) observer.disconnect();
                });
                observer.observe(document.body, { childList: true, subtree: true });
                window.setTimeout(() => observer.disconnect(), 10000);
              }
            }}
          >
            تخطي إلى المحتوى الرئيسي
          </a>
        )}

      {!isStandaloneBookingPage && (
        <Navbar
          activeTab={activeTab}
          onNavigateSection={handleNavigateSection}
          onNavigatePage={handleNavigatePage}
          onOpenBooking={handleOpenBooking}
          activeDestinationSlug={activeDestinationSlug}
          destinationsHubOpen={destinationsHubOpen}
          onNavigateDestinationsHub={handleOpenDestinationsHub}
          onNavigateDestination={handleOpenDestinationPage}
        />
      )}

      {/* A status line, not a banner: it sits in the page under the header, so
          it can never cover a button or a line of the page it is about. */}
      {showPricingNotice && pricingAuthorityMessage && (
        <div className="relative z-30 border-b border-[#C9A96B]/25 bg-[#101010]" role="region" aria-label="تنبيهات الموقع">
          <div
            role="status"
            aria-live="polite"
            className="mx-auto flex max-w-7xl items-start gap-3 px-3 sm:px-6 lg:px-8 py-2 text-xs leading-relaxed text-[#DFC89B]"
          >
            <span className="flex-1">{pricingAuthorityMessage}</span>
            <button
              type="button"
              onClick={() => setDismissedPricingNotice(pricingAuthorityMessage)}
              aria-label="إغلاق تنبيه الأسعار"
              className="shrink-0 -mt-1 -mb-1 grid h-8 w-8 place-items-center rounded-lg text-[#9A9A96] hover:text-white transition-colors"
            >
              <span aria-hidden="true" className="text-base leading-none">×</span>
            </button>
          </div>
        </div>
      )}


      {!isStandaloneBookingPage && activeTab === 'home' && destinationsHubOpen && !activeDestinationSlug && (
        <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] text-sm">جاري تحميل دليل الوجهات...</div>}>
          <LazyDestinationsHubPage
            onNavigateHome={() => { setDestinationsHubOpen(false); window.history.pushState({}, '', '/'); window.scrollTo({ top: 0 }); }}
          />
        </Suspense>
      )}

      {!isStandaloneBookingPage && activeTab === 'home' && activeDestinationSlug && (
        <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] text-sm">جاري تحميل دليل الوجهة...</div>}>
          <LazyDestinationPage
            slug={activeDestinationSlug}
            onNavigateHome={() => { setActiveDestinationSlug(null); window.history.pushState({}, '', '/'); window.scrollTo({ top: 0 }); }}
            onBook={(origin, destination) => { setActiveDestinationSlug(null); window.history.pushState({}, '', '/'); handleOpenBookingWithDestination(origin, destination); }}
          />
        </Suspense>
      )}

      {!isStandaloneBookingPage && activeTab === 'home' && !activeDestinationSlug && activeCategorySlug && (
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-[#171717] text-[#C9A96B] text-sm">
              جاري تحميل صفحة الفئة...
            </div>
          }
        >
          <LazyServiceCategoryPage
            slug={activeCategorySlug}
            pricingRules={customerPricingRules}
            onNavigateHome={() => handleNavigateSection('home')}
            onNavigateCategory={handleOpenCategoryPage}
            onBookCategory={handleOpenBookingWithCategory}
          />
        </Suspense>
      )}

      {!isStandaloneBookingPage && activeTab === 'home' && !activeCategorySlug && !activeDestinationSlug && !destinationsHubOpen && (
        <main id="main-content" tabIndex={-1}>
          <Hero
            onOpenBooking={handleOpenBooking}
            onNavigateServices={() => handleNavigateSection('fleet')}
          />
          <section id="home-booking" ref={bookingSectionRef} className="px-4 sm:px-6 pt-6 pb-8" aria-label="استمارة الحجز">
            <div className="max-w-4xl mx-auto">
              {hasMountedBooking ? <BookingModalErrorBoundary>
                <Suspense
                  fallback={
                    <div className="rounded-3xl border border-[#C9A96B]/30 bg-[#171717] p-8 text-center text-sm text-[#C9A96B]" role="status" aria-live="polite">
                      جاري تجهيز نموذج الحجز...
                    </div>
                  }
                >
                  <BookingModalChunkReady>
                    <LazyBookingModal
                      {...bookingFormProps}
                      presentation="inline"
                      isOpen={false}
                      expanded={inlineExpanded}
                      onClose={() => setInlineExpanded(false)}
                    />
                  </BookingModalChunkReady>
                </Suspense>
              </BookingModalErrorBoundary> : (
                <div className="min-h-[180px] rounded-3xl border border-[#C9A96B]/20 bg-[#171717]" aria-hidden="true" />
              )}
            </div>
          </section>
          <DeferredSection placeholderMinHeight={620}>
            <Suspense fallback={<div style={{ minHeight: 620 }} aria-hidden="true" />}>
              <LazyServicesSection
                pricingRules={customerPricingRules}
                onSelectTransfer={handleOpenAirportTransfer}
                onSelectCategory={handleOpenBookingWithCategory}
                onOpenCategoryPage={handleOpenCategoryPage}
              />
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={440}>
            <Suspense fallback={<div style={{ minHeight: 440 }} aria-hidden="true" />}>
              <LazyDailyRentalSection onSelectPackage={handleOpenDailyRental} />
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={420}>
            <Suspense fallback={<div style={{ minHeight: 420 }} aria-hidden="true" />}>
              <LazyWhyAlWakeelSection/>
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={560}>
            <Suspense fallback={<div style={{ minHeight: 560 }} aria-hidden="true" />}>
              <LazyDestinationsSection
                services={services}
                pricingRules={customerPricingRules}
                onSelectDestination={handleOpenBookingWithDestination}
                onOpenBooking={handleOpenBooking}
              />
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={320}>
            <Suspense fallback={<div style={{ minHeight: 320 }} aria-hidden="true" />}>
              <LazyContactSection/>
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={520}>
            <Suspense fallback={<div style={{ minHeight: 520 }} aria-hidden="true" />}>
              <LazyFAQSection onOpenBooking={handleOpenBooking} />
            </Suspense>
          </DeferredSection>
        </main>
      )}

      {activeTab === 'airport-transfers' && (
        <SectionPage
          path="/airport-transfers"
          eyebrow="AIRPORT TRANSFERS"
          title="حجز ليموزين من الإسكندرية إلى المطارات واستقبال الوصول"
          description="سيارة خاصة من الإسكندرية إلى مطار برج العرب أو مطار القاهرة، واستقبال من المطارات إلى عنوانك. تشمل الوجهات مطار العلمين DBB وسفنكس؛ حدّد الاتجاه ومبنى الركاب والفئة لمراجعة السعر قبل التأكيد."
        >
          <DeferredSection placeholderMinHeight={620}>
            <Suspense fallback={<div style={{ minHeight: 620 }} aria-hidden="true" />}>
              <LazyServicesSection
                pricingRules={customerPricingRules}
                onSelectTransfer={handleOpenAirportTransfer}
                onSelectCategory={handleOpenBookingWithCategory}
                onOpenCategoryPage={handleOpenCategoryPage}
              />
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={360}>
            <Suspense fallback={<div style={{ minHeight: 360 }} aria-hidden="true" />}>
              <LazyAirportTransfersEditorial/>
            </Suspense>
          </DeferredSection>
        </SectionPage>
      )}

      {activeTab === 'services' && (
        <SectionPage
          path="/services"
          eyebrow="SERVICE CATEGORIES"
          title="فئات سيارات ليموزين الإسكندرية"
          description="قارن السيدان وبريميوم وميني فان وميني فان فخمة وفان لرحلات مطار برج العرب والقاهرة والعلمين والانتقالات الخاصة. اختر الفئة حسب الركاب والحقائب وراجع السعر قبل التأكيد."
        >
          <DeferredSection placeholderMinHeight={620}>
            <Suspense fallback={<div style={{ minHeight: 620 }} aria-hidden="true" />}>
              <LazyServicesSection
                pricingRules={customerPricingRules}
                onSelectTransfer={handleOpenAirportTransfer}
                onSelectCategory={handleOpenBookingWithCategory}
                onOpenCategoryPage={handleOpenCategoryPage}
              />
            </Suspense>
          </DeferredSection>
          <DeferredSection placeholderMinHeight={360}>
            <Suspense fallback={<div style={{ minHeight: 360 }} aria-hidden="true" />}>
              <LazyServiceCategoriesEditorial/>
            </Suspense>
          </DeferredSection>
        </SectionPage>
      )}

      {activeTab === 'daily-rental-page' && (
        <SectionPage
          path="/daily-rental"
          eyebrow="DAILY RENTAL"
          title="سيارة بسائق باليوم في الإسكندرية"
          description="احجز سيارة بسائق باليوم داخل الإسكندرية، واختر باقة 8 ساعات حتى 120 كم أو 12 ساعة حتى 150 كم. السعر وحدود الاستخدام معلنة قبل إرسال الطلب، والوجهات خارج نطاق الباقة تحتاج مراجعة."
        >
          <DeferredSection placeholderMinHeight={440}>
            <Suspense fallback={<div style={{ minHeight: 440 }} aria-hidden="true" />}>
              <LazyDailyRentalSection onSelectPackage={handleOpenDailyRental} />
            </Suspense>
          </DeferredSection>
        </SectionPage>
      )}

      {activeTab === 'contact-page' && (
        <SectionPage
          path="/contact"
          eyebrow="CONTACT"
          title="تواصل مع مكتب حجز ليموزين الإسكندرية"
          description="لترتيب سيارة خاصة من الإسكندرية إلى مطار برج العرب أو القاهرة، أو استقبال مطار القاهرة والعلمين إلى عنوانك، أرسل تفاصيل المسار والموعد والركاب والحقائب لمراجعة الفئة والسعر."
        >
          <DeferredSection placeholderMinHeight={320}>
            <Suspense fallback={<div style={{ minHeight: 320 }} aria-hidden="true" />}>
              <LazyContactSection />
            </Suspense>
          </DeferredSection>
        </SectionPage>
      )}

      {COMPANY_PAGE_TABS.has(activeTab) && (
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] font-medium text-sm" role="status" aria-live="polite">
              جاري تحميل الصفحة...
            </div>
          }
        >
          <LazyCompanyPage slug={activeTab as CompanyPageSlug} onBack={() => handleNavigateSection('home')} />
        </Suspense>
      )}

      {activeTab === 'profile' && (
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] font-medium text-sm" role="status" aria-live="polite">
              جاري تحميل الحساب...
            </div>
          }
        >
          <LazyCustomerProfilePage
            onBack={() => handleNavigateSection('home')}
            onOpenBookings={() => handleNavigateSection('my-bookings')}
            onOpenBooking={(origin, destination) => handleOpenBookingWithDestination(origin || 'الإسكندرية', destination || 'مطار الإسكندرية الدولي')}
          />
        </Suspense>
      )}

      {activeTab === 'my-bookings' && (
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] font-medium text-sm">
              جاري تحميل سجل الحجوزات...
            </div>
          }
        >
          <LazyCustomerBookings onOpenBooking={handleOpenBooking} />
        </Suspense>
      )}

      {activeTab === 'admin' && (
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center text-[#C9A96B] font-medium text-sm">
              جاري تحميل لوحة التحكم الإدارية...
            </div>
          }
        >
          <LazyAdminDashboard
            services={services}
            vehicles={vehicles}
            pricingRules={pricingRules}
            onPricingRulesUpdated={handlePricingRulesUpdated}
          />
        </Suspense>
      )}

      {!isStandaloneBookingPage && (
        <DeferredSection placeholderMinHeight={260}>
          <Suspense fallback={<div style={{ minHeight: 260 }} aria-hidden="true" />}>
            <LazyFooter
              onNavigate={handleNavigateSection}
              onNavigatePage={handleNavigatePage}
              onOpenBooking={handleOpenBooking}
              onOpenCategoryPage={handleOpenCategoryPage}
              onNavigateDestinationsHub={handleOpenDestinationsHub}
              onNavigateDestination={handleOpenDestinationPage}
            />
          </Suspense>
        </DeferredSection>
      )}

      {installCardOpen && (
        <Suspense fallback={null}>
          <LazyInstallLanding onClose={closeInstallCard} />
        </Suspense>
      )}

      {hasMountedBooking && !showsInlineBookingForm && (
        <BookingModalErrorBoundary>
          <Suspense
            fallback={
              isBookingOpen ? (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-[#101010]/85 backdrop-blur-md text-[#C9A96B] text-sm"
                  role="status"
                  aria-live="polite"
                >
                  جاري تجهيز نموذج الحجز...
                </div>
              ) : null
            }
          >
            <BookingModalChunkReady>
              <LazyBookingModal
                {...bookingFormProps}
                isOpen={isBookingOpen}
                onClose={() => {
                  setIsBookingOpen(false);
                  if (isStandaloneBookingPage) window.location.assign('/');
                }}
              />
            </BookingModalChunkReady>
          </Suspense>
        </BookingModalErrorBoundary>
      )}

      {!isStandaloneBookingPage && <WhatsAppFab />}
      <OfflineIndicator />

      </div>
    </NotificationProvider>
  );
}
