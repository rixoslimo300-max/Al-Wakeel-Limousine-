import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { Navbar } from './components/Navbar';
import { PushForegroundListener, PushNotificationControl } from './components/PushNotificationControl';
import { Hero } from './components/Hero';
import { QuickBookingBar, QuickBookingPreset } from './components/QuickBookingBar';
import { ServicesSection, AirportTransferSelection } from './components/ServicesSection';
import { DailyRentalSection } from './components/DailyRentalSection';
import { WhyAlWakeelSection } from './components/WhyAlWakeelSection';
import type { BookingFlowMode } from './components/BookingModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { NotificationProvider } from './contexts/NotificationContext';
import { BookingModalErrorBoundary, BookingModalChunkReady } from './components/BookingModalErrorBoundary';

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
import { Footer } from './components/Footer';
import { DestinationsSection } from './components/DestinationsSection';
import { ContactSection } from './components/ContactSection';
import { FAQSection } from './components/FAQSection';
import { WhatsAppFab } from './components/WhatsAppFab';
import type { CompanyPageSlug } from './components/CompanyPage';
import { Service, Vehicle, PricingRule, ServiceCategoryKey } from './types';
import { initialServices, initialVehicles, initialPricingRules } from './data/mockData';
import { extractStructuredRouteRules, DailyRentalPackageId } from './lib/bookingEngine';
import { parsePricingRule, parsePricingRules } from './lib/pricingRuleParser';
import { getPricingAuthorityMessage, resolveCustomerPricingRules, type PricingAuthority } from './lib/catalogAuthority';
import {
  ServiceCategorySlug,
  parseServiceSlugFromLocation,
  getServiceCategoryPath,
} from './data/seoCatalog';
import { syncPageSeoAndSchema } from './lib/seoAndShare';
import {
  CatalogSliceKey,
  CatalogSyncState,
  CATALOG_INITIAL_SYNC_TIMEOUT_MS,
  CATALOG_REFRESH_DISPLAY_MS,
  createCatalogSliceTracker,
  createInitialCatalogSyncState,
  deriveCatalogSyncFlags,
  evaluateCatalogSnapshotTransition,
} from './lib/catalogSync';


const LazyServiceCategoryPage = React.lazy(() =>
  import('./components/ServiceCategoryPage').then((mod) => ({
    default: mod.ServiceCategoryPage,
  }))
);

const LazyBookingModal = React.lazy(() =>
  import('./components/BookingModal').then((mod) => ({
    default: mod.BookingModal,
  }))
);

const COMPANY_PAGE_PATHS: Record<string, CompanyPageSlug> = {
  '/about': 'about', '/vision': 'vision', '/privacy-policy': 'privacy-policy', '/company-policy': 'company-policy',
  '/el-alamein-airport': 'el-alamein-airport',
  '/booking-confirmation': 'booking-confirmation', '/pricing-quotes': 'pricing-quotes',
  '/service-category': 'service-category', '/passengers-luggage': 'passengers-luggage',
  '/schedule-pickup': 'schedule-pickup', '/changes-cancellation': 'changes-cancellation',
  '/waiting-emergencies': 'waiting-emergencies', '/payment': 'payment',
  '/customer-responsibilities': 'customer-responsibilities',
  '/communication-complaints': 'communication-complaints', '/terms-updates': 'terms-updates',
};
const COMPANY_PAGE_TABS = new Set(['about', 'vision', 'privacy-policy', 'company-policy',
  'el-alamein-airport', 'booking-confirmation', 'pricing-quotes', 'service-category', 'passengers-luggage',
  'schedule-pickup', 'changes-cancellation', 'waiting-emergencies', 'payment',
  'customer-responsibilities', 'communication-complaints', 'terms-updates']);
const ROUTE_PATHS: Record<string, string> = {
  about: '/about', vision: '/vision', 'privacy-policy': '/privacy-policy', 'el-alamein-airport': '/el-alamein-airport',
  'company-policy': '/company-policy', 'booking-confirmation': '/booking-confirmation',
  'pricing-quotes': '/pricing-quotes', 'service-category': '/service-category',
  'passengers-luggage': '/passengers-luggage', 'schedule-pickup': '/schedule-pickup',
  'changes-cancellation': '/changes-cancellation', 'waiting-emergencies': '/waiting-emergencies',
  payment: '/payment', 'customer-responsibilities': '/customer-responsibilities',
  'communication-complaints': '/communication-complaints', 'terms-updates': '/terms-updates',
  profile: '/profile', 'my-bookings': '/my-bookings', admin: '/admin'
};

function getInitialTab(): string {
  if (typeof window === 'undefined') return 'home';
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (COMPANY_PAGE_PATHS[path]) return COMPANY_PAGE_PATHS[path];
  if (path === '/profile') return 'profile';
  if (path === '/my-bookings') return 'my-bookings';
  if (path === '/admin') return 'admin';
  return 'home';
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
  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [activeCategorySlug, setActiveCategorySlug] = useState<ServiceCategorySlug | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseServiceSlugFromLocation(
      window.location.pathname,
      window.location.search,
      window.location.hash
    );
  });
  const isStandaloneBookingPage = typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/book';
  const [isBookingOpen, setIsBookingOpen] = useState<boolean>(isStandaloneBookingPage);
  const [hasMountedBooking, setHasMountedBooking] = useState<boolean>(isStandaloneBookingPage);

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
  const [bookingOpenedFromQuickBar, setBookingOpenedFromQuickBar] = useState<boolean>(false);
  const [bookingOpenNonce, setBookingOpenNonce] = useState<number>(0);
  const [pendingEditReturnStep, setPendingEditReturnStep] = useState<1 | 2 | 3 | null>(null);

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
  const [catalogSync, setCatalogSync] = useState<CatalogSyncState>(() => {
    const base = createInitialCatalogSyncState();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ...base,
        initialPending: { services: false, vehicles: false, pricing: false },
        isLoading: false,
      };
    }
    return base;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const slug = parseServiceSlugFromLocation(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      setActiveCategorySlug(slug);
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (COMPANY_PAGE_PATHS[path]) setActiveTab(COMPANY_PAGE_PATHS[path]);
      else if (path === '/profile' || path === '/my-bookings' || path === '/admin') setActiveTab(path.slice(1));
      else setActiveTab('home');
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
      return;
    }

    routeRobotsMeta?.remove();

    // CompanyPage owns its route-specific title, description, canonical, social
    // metadata and WebPage/Breadcrumb schema. Do not reset these to the homepage.
    if (COMPANY_PAGE_TABS.has(activeTab)) return;

    syncPageSeoAndSchema(activeTab === 'home' ? activeCategorySlug : null);
  }, [activeTab, activeCategorySlug, isStandaloneBookingPage]);

  useEffect(() => {
    if (isBookingOpen) setHasMountedBooking(true);
  }, [isBookingOpen]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    const tracker = createCatalogSliceTracker();
    const refreshTimers: Partial<Record<CatalogSliceKey, number>> = {};
    let idleHandle: number | undefined;
    const latestCatalog = {
      services: cached?.services || initialServices,
      vehicles: cached?.vehicles || initialVehicles,
      pricingRules: extractStructuredRouteRules(cached?.pricingRules || initialPricingRules),
    };

    const settleAllInitial = () => {
      if (cancelled) return;
      setCatalogSync((prev) => {
        if (!prev.isLoading) return prev;
        const initialPending = { services: false, vehicles: false, pricing: false };
        return {
          ...prev,
          initialPending,
          ...deriveCatalogSyncFlags(initialPending, prev.refreshing),
        };
      });
    };

    let initialSafetyTimer: number | undefined;

    const handleOffline = () => {
      settleAllInitial();
      setPricingAuthority('fallback');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
    }

    const recordSliceSnapshot = (
      slice: CatalogSliceKey,
      metadata: { fromCache?: boolean },
      docChangesCount: number
    ) => {
      if (cancelled) return;
      const transition = evaluateCatalogSnapshotTransition(tracker, slice, {
        fromCache: Boolean(metadata?.fromCache),
        docChangesCount,
      });

      setCatalogSync((prev) => {
        const nextInitialPending = {
          ...prev.initialPending,
          [slice]: transition.nextInitialPending,
        };
        const nextRefreshing = transition.shouldTriggerRefresh
          ? { ...prev.refreshing, [slice]: true }
          : prev.refreshing;

        return {
          initialPending: nextInitialPending,
          refreshing: nextRefreshing,
          ...deriveCatalogSyncFlags(nextInitialPending, nextRefreshing),
          lastSyncedAt: Date.now(),
        };
      });

      if (transition.shouldTriggerRefresh) {
        if (refreshTimers[slice]) {
          window.clearTimeout(refreshTimers[slice]);
        }
        refreshTimers[slice] = window.setTimeout(() => {
          if (cancelled) return;
          setCatalogSync((prev) => {
            if (!prev.refreshing[slice]) return prev;
            const nextRefreshing = { ...prev.refreshing, [slice]: false };
            return {
              ...prev,
              refreshing: nextRefreshing,
              ...deriveCatalogSyncFlags(prev.initialPending, nextRefreshing),
            };
          });
        }, CATALOG_REFRESH_DISPLAY_MS);
      }
    };

    const startLiveCatalogSync = async () => {
      try {
        const {
          db,
          collection,
          onSnapshot,
          isOfflineOrNetworkError,
        } = await import('./lib/firebaseFirestore');
        if (cancelled) return;

        const handleSyncError = (slice: CatalogSliceKey) => (error: unknown) => {
          if (!cancelled) {
            setCatalogSync((prev) => {
              const nextInitialPending = { ...prev.initialPending, [slice]: false };
              return {
                ...prev,
                initialPending: nextInitialPending,
                ...deriveCatalogSyncFlags(nextInitialPending, prev.refreshing),
              };
            });
          }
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
              recordSliceSnapshot(
                'services',
                servicesSnapshot.metadata,
                servicesSnapshot.docChanges().length
              );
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
              recordSliceSnapshot(
                'vehicles',
                vehiclesSnapshot.metadata,
                vehiclesSnapshot.docChanges().length
              );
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
              recordSliceSnapshot(
                'pricing',
                rulesSnapshot.metadata,
                rulesSnapshot.docChanges().length
              );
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
        settleAllInitial();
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
      initialSafetyTimer = window.setTimeout(
        settleAllInitial,
        CATALOG_INITIAL_SYNC_TIMEOUT_MS
      );
      void startLiveCatalogSync();
    };

    const scheduleLiveSync = () => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(beginLiveSync, { timeout: 1200 });
        return;
      }
      idleHandle = window.setTimeout(beginLiveSync, 400);
    };

    if (document.readyState === 'complete') {
      scheduleLiveSync();
    } else {
      window.addEventListener('load', scheduleLiveSync, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('load', scheduleLiveSync);
      if (idleHandle !== undefined) {
        if (typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleHandle);
        }
        window.clearTimeout(idleHandle);
      }
      if (initialSafetyTimer !== undefined) {
        window.clearTimeout(initialSafetyTimer);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
      }
      (Object.keys(refreshTimers) as CatalogSliceKey[]).forEach((key) => {
        if (refreshTimers[key]) window.clearTimeout(refreshTimers[key]);
      });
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
    setBookingOpenedFromQuickBar(false);
    setPendingEditReturnStep(null);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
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
    setBookingOpenedFromQuickBar(false);
    setPendingEditReturnStep(null);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
  };

  const handleOpenDailyRental = (packageId: DailyRentalPackageId) => {
    setBookingMode('daily_rental');
    setPreselectedDailyPackageId(packageId);
    setPreselectedDate(null);
    setPreselectedTime(null);
    setBookingOpenedFromQuickBar(false);
    setPendingEditReturnStep(null);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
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
    setPreselectedCategory(null);
    setBookingOpenedFromQuickBar(false);
    setPendingEditReturnStep(null);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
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
    setBookingOpenedFromQuickBar(false);
    setPendingEditReturnStep(null);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
  };

  const handleQuickBooking = (preset: QuickBookingPreset) => {
    setBookingMode('transfer');
    setPreselectedDailyPackageId(null);
    setPreselectedOrigin(preset.origin || 'الإسكندرية');
    setPreselectedDestination(preset.destination || 'مطار برج العرب الدولي');
    setPreselectedOriginCity(preset.originCity || null);
    setPreselectedDestinationCity(preset.destinationCity || null);
    setPreselectedDate(preset.travelDate || null);
    setPreselectedTime(preset.travelTime || null);
    setPreselectedPassengers(preset.passengersCount || 2);
    setPreselectedLuggage(preset.luggageCount ?? 0);
    setPreselectedCategory(preset.serviceCategory || null);
    setBookingOpenedFromQuickBar(true);
    setBookingOpenNonce((n) => n + 1);
    setIsBookingOpen(true);
  };

  const handleEditPassengersInQuickBar = (fromStep: 2 | 3) => {
    setIsBookingOpen(false);
    setPendingEditReturnStep(fromStep);
    setActiveCategorySlug(null);
    setActiveTab('home');
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setTimeout(() => {
      const bar = document.getElementById('quick-booking-bar');
      if (bar) {
        bar.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const selectEl = document.getElementById('qb-passengers') as HTMLSelectElement | null;
      if (selectEl) {
        selectEl.focus();
      }
    }, 80);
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

    const scrollTarget = () => {
      if (target === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const element = document.getElementById(target === 'fleet' ? 'services' : target);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (wasDifferentView) {
      setTimeout(scrollTarget, 70);
    } else {
      scrollTarget();
    }
  };

  return (
    <NotificationProvider>
      <PushForegroundListener />
      <PushNotificationControl onboardingOnly />
      <div className="aw-app-shell min-h-screen bg-[#171717] text-[#F6F5F1] selection:bg-[#C9A96B] selection:text-[#171717]" dir="rtl">

      {pricingAuthorityMessage && (
        <div className="mx-auto max-w-7xl px-4 pt-3" role="status" aria-live="polite">
          <div className="rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3.5 py-2.5 text-xs leading-relaxed text-[#DFC89B]">
            {pricingAuthorityMessage}
          </div>
        </div>
      )}

      {!isStandaloneBookingPage && (
        <Navbar
          activeTab={activeTab}
          onNavigateSection={handleNavigateSection}
          onOpenBooking={handleOpenBooking}
        />
      )}

      {!isStandaloneBookingPage && activeTab === 'home' && activeCategorySlug && (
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

      {!isStandaloneBookingPage && activeTab === 'home' && !activeCategorySlug && (
        <main>
          <Hero
            onOpenBooking={handleOpenBooking}
            onNavigateServices={() => handleNavigateSection('fleet')}
          />
          <QuickBookingBar
            pricingRules={customerPricingRules}
            onStartBooking={handleQuickBooking}
          />
          <ServicesSection
            pricingRules={customerPricingRules}
            onSelectTransfer={handleOpenAirportTransfer}
            onSelectCategory={handleOpenBookingWithCategory}
            onOpenCategoryPage={handleOpenCategoryPage}
          />
          <DailyRentalSection
            onSelectPackage={handleOpenDailyRental}
          />
          <WhyAlWakeelSection />
          <DestinationsSection
            services={services}
            pricingRules={customerPricingRules}
            onSelectDestination={handleOpenBookingWithDestination}
            onOpenBooking={handleOpenBooking}
          />
          <ContactSection />
          <FAQSection onOpenBooking={handleOpenBooking} />
        </main>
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
            onOpenBooking={(origin, destination) => handleOpenBookingWithDestination(origin || 'الإسكندرية', destination || 'مطار برج العرب الدولي')}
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
        <Footer
          onNavigate={handleNavigateSection}
          onOpenBooking={handleOpenBooking}
          onOpenCategoryPage={handleOpenCategoryPage}
        />
      )}

      {hasMountedBooking && (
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
                isOpen={isBookingOpen}
                onClose={() => {
                  setIsBookingOpen(false);
                  if (isStandaloneBookingPage) window.location.assign('/');
                }}
                pricingRules={customerPricingRules}
                initialBookingMode={bookingMode}
                preselectedDailyPackageId={preselectedDailyPackageId}
                preselectedOrigin={preselectedOrigin}
                preselectedDestination={preselectedDestination}
                preselectedOriginCity={preselectedOriginCity}
                preselectedDestinationCity={preselectedDestinationCity}
                preselectedDate={preselectedDate}
                preselectedTime={preselectedTime}
                preselectedPassengers={preselectedPassengers}
                preselectedLuggage={preselectedLuggage}
                preselectedCategory={preselectedCategory}
                openedFromQuickBar={bookingOpenedFromQuickBar}
                openTriggerNonce={bookingOpenNonce}
                returnToStepAfterEdit={pendingEditReturnStep}
                onClearReturnStep={() => setPendingEditReturnStep(null)}
                onEditPassengersAtEntry={handleEditPassengersInQuickBar}
                onBookingSubmitted={() => {
                  setActiveTab('my-bookings');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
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
