import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User as UserIcon, LogOut, Calendar, Wrench, PhoneCall, MessageCircle, Menu, X, ChevronLeft, ChevronDown, MapPin, Link2, AlertTriangle, Bell } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useNotifications } from '../contexts/NotificationContext';
const LazyNotificationCenter = React.lazy(() =>
  import('./NotificationCenter').then((mod) => ({ default: mod.NotificationCenter }))
);
import { COMPANY_WHATSAPP_URL, COMPANY_TEL_HREF } from '../lib/companyContact';
import { describeGoogleAuthFailure } from '../lib/authBrowser';
import { isPlainLeftClick } from '../lib/linkActivation';
import {
  DESTINATION_HUB_PATH,
  DESTINATION_PAGES,
  DESTINATION_PAGE_SLUGS,
  type DestinationPageSlug,
} from '../data/destinationPages';


type GoogleAuthModule = typeof import('../lib/googleAuth');

interface NavbarProps {
  activeTab: string;
  onNavigatePage?: (page: SectionPageId) => void;
  onNavigateSection: (
    target:
      | 'home'
      | 'services'
      | 'daily-rental'
      | 'fleet'
      | 'why-al-wakeel'
      | 'contact'
      | 'contact-footer'
      | 'profile'
      | 'my-bookings'
      | 'admin'
  ) => void;
  onOpenBooking: () => void;
  /** The destination screen the visitor is on, when one is open. */
  activeDestinationSlug?: DestinationPageSlug | null;
  destinationsHubOpen?: boolean;
  onNavigateDestinationsHub?: () => void;
  onNavigateDestination?: (slug: DestinationPageSlug) => void;
}

export type SectionPageId = 'home' | 'airport-transfers' | 'services' | 'daily-rental-page' | 'contact-page';

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onNavigateSection,
  onNavigatePage,
  onOpenBooking,
  activeDestinationSlug = null,
  destinationsHubOpen = false,
  onNavigateDestinationsHub,
  onNavigateDestination,
}) => {
  const { user, unreadCount } = useNotifications();
  const [avatarError, setAvatarError] = useState(false);
  const googleAuthModuleRef = useRef<GoogleAuthModule | null>(null);
  const googleAuthLoadRef = useRef<Promise<GoogleAuthModule | null> | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const mobileMenuDialogRef = useRef<HTMLDivElement>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement>(null);
  const [authConflictOpen, setAuthConflictOpen] = useState(false);
  const authConflictDialogRef = useRef<HTMLDivElement>(null);
  const authConflictCloseRef = useRef<HTMLButtonElement>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const closeNotifications = useCallback(() => setNotificationsOpen(false), []);

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 12);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.uid, user?.photoURL]);

  // The Google sign-in module brings firebase/auth with it, so it is fetched
  // when someone reaches for the sign-in control, not on every page view. The
  // load starts on pointer/focus intent and is awaited by the click handler,
  // which keeps the browser's user activation for the popup.
  const loadGoogleAuth = useCallback((): Promise<GoogleAuthModule | null> => {
    if (googleAuthModuleRef.current) return Promise.resolve(googleAuthModuleRef.current);
    if (!googleAuthLoadRef.current) {
      googleAuthLoadRef.current = import('../lib/googleAuth')
        .then((googleAuthModule) => {
          googleAuthModuleRef.current = googleAuthModule;
          return googleAuthModule;
        })
        .catch((error: unknown) => {
          googleAuthLoadRef.current = null;
          console.warn('Google auth module could not be loaded:', error);
          return null;
        });
    }
    return googleAuthLoadRef.current;
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setAuthConflictOpen(false);
        return;
      }

      const activeDialog = authConflictOpen ? authConflictDialogRef.current : mobileMenuOpen ? mobileMenuDialogRef.current : null;
      if (e.key === 'Tab' && activeDialog) {
        const focusable = Array.from(activeDialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
        if (focusable.length === 0) { e.preventDefault(); activeDialog.focus(); return; }
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !activeDialog.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !activeDialog.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
        return;
      }
      if (e.key !== 'Tab' || !mobileMenuOpen) return;
      const dialog = mobileMenuDialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);

      if (focusable.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !dialog.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, authConflictOpen]);

  useEffect(() => {
    if (!authConflictOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => authConflictCloseRef.current?.focus());
    return () => { window.cancelAnimationFrame(frame); if (previouslyFocused?.isConnected) previouslyFocused.focus(); };
  }, [authConflictOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      document.body.style.overflow = '';
      return;
    }

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => mobileMenuCloseRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = '';
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [mobileMenuOpen]);

  const handleLogin = async () => {
    setAuthNotice(null);
    try {
      const googleAuthModule = googleAuthModuleRef.current ?? await loadGoogleAuth();
      if (!googleAuthModule) {
        setAuthNotice('جارٍ تجهيز تسجيل الدخول الآمن. حاول مرة أخرى بعد لحظة.');
        return;
      }
      await googleAuthModule.startGoogleLogin(true);
      setMobileMenuOpen(false);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        setAuthConflictOpen(true);
      } else {
        console.error('[Google Auth] navbar login failed:', { code: code || 'unknown', error });
        const message = code === 'auth/popup-closed-by-user'
          ? 'أُغلقت نافذة Google قبل اكتمال تسجيل الدخول. لم يتم تأكيد الدخول؛ حاول مرة أخرى.'
          : code === 'auth/cancelled-popup-request'
            ? 'تم إلغاء طلب تسجيل الدخول. انتظر لحظة ثم حاول مرة أخرى.'
            : code === 'auth/not-ready'
              ? (error instanceof Error && error.message ? error.message : 'جارٍ تجهيز تسجيل الدخول. حاول مرة أخرى بعد لحظة.')
              : code === 'auth/popup-blocked'
              ? 'المتصفح منع نافذة Google المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.'
              : code === 'auth/unauthorized-domain'
                ? `عنوان الموقع (${window.location.hostname}) غير معتمد في إعدادات Firebase Authentication.`
                : code === 'auth/operation-not-allowed'
                  ? 'تسجيل الدخول باستخدام Google غير مفعّل في إعدادات Firebase.'
                  : describeGoogleAuthFailure(error);
        setAuthNotice(message);
        setMobileMenuOpen(false);
        setTimeout(() => setAuthNotice(null), 10000);
      }
    }
  };

  const handleSwitchToExistingGoogle = async () => {
    setAuthConflictOpen(false);
    setAuthNotice(null);
    try {
      const googleAuthModule = googleAuthModuleRef.current ?? await loadGoogleAuth();
      if (!googleAuthModule) {
        setAuthNotice('جارٍ تجهيز تسجيل الدخول الآمن. حاول مرة أخرى بعد لحظة.');
        return;
      }
      await googleAuthModule.switchToExistingGoogleAccount();
      setMobileMenuOpen(false);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        setAuthConflictOpen(true);
      } else {
        console.error('[Google Auth] account switch failed:', { code: code || 'unknown', error });
        const message = code === 'auth/popup-closed-by-user'
          ? 'أُغلقت نافذة Google قبل اكتمال التبديل إلى الحساب.'
          : code === 'auth/cancelled-popup-request'
            ? 'تم إلغاء طلب التبديل إلى حساب Google.'
            : describeGoogleAuthFailure(error);
        setAuthNotice(message);
        setMobileMenuOpen(false);
        setTimeout(() => setAuthNotice(null), 10000);
      }
    }
  };

  const handleLogout = async () => {
    if (user?.isAnonymous) {
      return;
    }
    try {
      setNotificationsOpen(false);
      // Signing out must stop this device from receiving the account's alerts:
      // drop the registration while the session still has the right to.
      try {
        const { disablePushNotifications } = await import('../lib/firebaseMessaging');
        await disablePushNotifications();
      } catch (error) {
        console.warn('[Push] Removing this device on sign-out failed:', error);
      }
      const { auth, signOut } = await import('../lib/firebaseAuth');
      await signOut(auth);
      setMobileMenuOpen(false);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleNav = (
    target:
      | 'home'
      | 'services'
      | 'daily-rental'
      | 'fleet'
      | 'why-al-wakeel'
      | 'contact'
      | 'contact-footer'
      | 'my-bookings'
      | 'admin'
      | 'profile'
  ) => {
    setMobileMenuOpen(false);
    onNavigateSection(target);
  };

  /** A menu entry opens its own page when it has one. */
  const handleItem = (item: { id: Parameters<typeof handleNav>[0]; page?: SectionPageId }) => {
    if (item.page && onNavigatePage) {
      setMobileMenuOpen(false);
      onNavigatePage(item.page);
      return;
    }
    handleNav(item.id);
  };

  const googleProfile = user?.providerData.find((provider) => provider.providerId === 'google.com');
  const profileName = user?.displayName || googleProfile?.displayName || user?.email?.split('@')[0] || 'عميل مسجل';
  const profilePhoto = user?.photoURL || googleProfile?.photoURL || null;

  const isAdmin =
    user?.email === 'eyad.marine30@gmail.com' &&
    user.emailVerified === true;
  const isGoogleUser = Boolean(user && !user.isAnonymous);

  const navItems: Array<{
    id: 'home' | 'services' | 'daily-rental' | 'fleet' | 'why-al-wakeel' | 'contact' | 'contact-footer' | 'my-bookings' | 'admin' | 'profile';
    label: string;
    /** The page this entry opens; without it the entry scrolls the home section. */
    page?: SectionPageId;
    icon?: React.ComponentType<{ className?: string }>;
    isAdmin?: boolean;
  }> = [
    { id: 'home', label: 'الرئيسية', page: 'home' },
    { id: 'services', label: 'انتقالات المطارات', page: 'airport-transfers' },
    { id: 'daily-rental', label: 'التأجير اليومي', page: 'daily-rental-page' },
    { id: 'fleet', label: 'فئات الخدمة', page: 'services' },
    { id: 'contact', label: 'تواصل معنا', page: 'contact-page' },
    ...(user ? [{ id: 'my-bookings' as const, label: 'سجل الحجوزات', icon: Calendar }] : []),
    ...(isAdmin ? [{ id: 'admin' as const, label: 'الإدارة', icon: Wrench, isAdmin: true }] : []),
  ];

  const destinationsActive = destinationsHubOpen || Boolean(activeDestinationSlug);

  // Opening the menu on a destination page shows the group already expanded, so
  // the visitor can see which page is current instead of guessing.
  useEffect(() => {
    if (mobileMenuOpen && destinationsActive) setDestinationsOpen(true);
  }, [mobileMenuOpen, destinationsActive]);

  /** Follow a menu link inside the app; the href stays for everything else. */
  const followLink = (event: React.MouseEvent<HTMLAnchorElement>, navigate: () => void) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    setMobileMenuOpen(false);
    navigate();
  };

  const destinationsGroup = (
    <div>
      <div className="flex items-center gap-1">
        <a
          href={`${DESTINATION_HUB_PATH}/`}
          onClick={(event) => followLink(event, () => onNavigateDestinationsHub?.())}
          aria-current={destinationsHubOpen ? 'page' : undefined}
          className={`flex-1 min-w-0 flex items-center justify-between px-3.5 min-h-[48px] rounded-xl text-right transition-colors ${
            destinationsActive
              ? 'bg-[#252525] text-[#C9A96B] border border-[#C9A96B]/35 font-semibold'
              : 'text-[#F6F5F1] hover:bg-[#252525]/60 border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2.5 text-sm">
            <MapPin className="w-4 h-4 text-[#C9A96B] shrink-0" />
            <span>الوجهات</span>
          </span>
          <ChevronLeft className={`w-4 h-4 ${destinationsActive ? 'text-[#C9A96B]' : 'text-[#9A9A96]/60'}`} />
        </a>
        <button
          type="button"
          onClick={() => setDestinationsOpen((open) => !open)}
          aria-expanded={destinationsOpen}
          aria-controls="drawer-destinations"
          aria-label={destinationsOpen ? 'إخفاء وجهات الليموزين' : 'عرض وجهات الليموزين'}
          className="w-10 h-10 shrink-0 rounded-xl bg-[#252525] border border-[#C9A96B]/25 flex items-center justify-center text-[#9A9A96] hover:text-white"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${destinationsOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {destinationsOpen && (
        <div id="drawer-destinations" className="mt-1 mr-2 pr-2 border-r border-[#C9A96B]/15 space-y-1">
          {DESTINATION_PAGE_SLUGS.map((slug) => {
            const entry = DESTINATION_PAGES[slug];
            const isCurrent = activeDestinationSlug === slug;
            return (
              <a
                key={slug}
                href={`/destinations/${slug}/`}
                onClick={(event) => followLink(event, () => onNavigateDestination?.(slug))}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex items-center min-h-[44px] rounded-xl px-3 text-sm transition-colors ${
                  isCurrent
                    ? 'bg-[#252525] text-[#C9A96B] font-semibold'
                    : 'text-[#F6F5F1] hover:bg-[#252525]/60'
                }`}
              >
                <span className="truncate">{entry.menuLabelAr}</span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <>
      <header data-scrolled={isScrolled ? "true" : "false"} className="aw-site-header sticky top-0 z-40 bg-[#171717]/90 backdrop-blur-md border-b border-[#C9A96B]/20 text-[#F6F5F1]">
        <div className="max-w-7xl mx-auto px-2 min-[400px]:px-3 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-1 md:gap-6">
          
          {/* Brand Logo & Title */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-3 cursor-pointer group min-w-0 md:shrink-0 text-right focus-visible:outline-2 focus-visible:outline-[#C9A96B] rounded-xl"
          >
            <span className="relative grid h-9 w-9 min-[400px]:h-10 min-[400px]:w-10 md:h-12 md:w-12 shrink-0 place-items-center rounded-full transition-transform duration-500 group-hover:scale-105">
              <img src="/brand-emblem.webp?v=20261218" alt="شعار الوكيل" width="48" height="48" className="h-9 w-9 min-[400px]:h-10 min-[400px]:w-10 md:h-12 md:w-12 rounded-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,.55)]" />
            </span>
            <div className="min-w-0 flex flex-col">
              <span data-testid="brand-name" className="text-sm sm:text-base font-bold text-white leading-tight whitespace-normal md:whitespace-nowrap">
                <span className="min-[400px]:hidden">الوكيل لليموزين</span>
                {/* From the desktop breakpoint up the brand sits in one line beside the
                    navigation row, so it takes the short name instead of wrapping
                    into three lines that overlapped the menu. */}
                <span className="hidden min-[400px]:inline xl:hidden">الوكيل لخدمات الليموزين</span>
                <span className="hidden xl:inline">الوكيل لليموزين</span>
              </span>
              <span data-testid="brand-latin" className="font-latin decorative-en-small text-[#C9A96B]/90 leading-tight whitespace-nowrap truncate tracking-tight" dir="ltr">
                <span className="min-[400px]:hidden">Al Wakeel · Since 2014</span>
                {/* The Latin line is the first thing to go when the header row is
                    crowded: it stays on phones and tablets, and returns once the
                    desktop row has room for it. */}
                <span className="hidden min-[400px]:inline lg:hidden xl:inline">Al Wakeel Limousine · Since 2014</span>
              </span>
            </div>
          </button>

          {/* Desktop Minimalist Navigation Links */}
          <nav className="hidden xl:flex items-center gap-3" aria-label="التنقل الرئيسي">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id || (item.page ? activeTab === item.page : false);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItem(item)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#C9A96B] rounded-md ${
                    item.isAdmin
                      ? isActive
                        ? 'text-[#C9A96B] font-semibold'
                        : 'text-[#C9A96B]/85 hover:text-[#DFC89B]'
                      : isActive
                        ? 'text-white font-semibold'
                        : 'text-[#F6F5F1]/75 hover:text-white'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 text-[#C9A96B] shrink-0" />}
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#C9A96B] rounded-full"
                    />
                  )}
                </button>
              );
            })}
            <a
              href={`${DESTINATION_HUB_PATH}/`}
              onClick={(event) => followLink(event, () => onNavigateDestinationsHub?.())}
              aria-current={destinationsHubOpen ? "page" : undefined}
              className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C9A96B] rounded-md ${
                destinationsActive
                  ? 'text-white font-semibold'
                  : 'text-[#F6F5F1]/75 hover:text-white'
              }`}
            >
              <span>الوجهات</span>
              {destinationsActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#C9A96B] rounded-full"
                />
              )}
            </a>
          </nav>

          {/* Primary CTA, Auth & Mobile Menu Toggle */}
          <div className="flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-3 shrink-0">
            {/* On a phone the call button stays in the header: the audience is
                mobile and reaching a person must be one tap. WhatsApp keeps the
                same slot from 480px up, and the menu carries both below that. */}
            <a
              href={COMPANY_TEL_HREF}
              aria-label="اتصل بمكتب الحجز"
              title="اتصال بمكتب الحجز"
              className="aw-header-contact min-[480px]:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#C9A96B]/45 bg-[#C9A96B]/10 text-[#C9A96B] hover:bg-[#C9A96B]/20 transition-colors shrink-0"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href={COMPANY_WHATSAPP_URL}
              aria-label="تواصل معنا على واتساب"
              title="واتساب"
              className="aw-header-contact hidden min-[480px]:inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#C9A96B]/35 text-[#C9A96B] hover:bg-[#C9A96B]/10 transition-colors shrink-0"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href={COMPANY_TEL_HREF}
              aria-label="اتصل بمكتب الحجز"
              title="اتصال بمكتب الحجز"
              className="aw-header-contact hidden min-[480px]:inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#C9A96B]/35 text-[#C9A96B] hover:bg-[#C9A96B]/10 transition-colors shrink-0"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href={COMPANY_TEL_HREF}
              className="hidden 2xl:flex items-center gap-2 text-xs text-[#B7B7B7] hover:text-white transition-colors px-2 py-2 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#C9A96B] shrink-0" />
              <span>اتصل بمكتب الحجز</span>
            </a>

            {/* Below the sm breakpoint the install pill would take more room than
                the brand name has, on every phone platform, so the header keeps
                the brand and the menu keeps the install entry. */}
            <span className="hidden sm:inline-flex">
              <PWAInstallButton />
            </span>

            <button
              type="button"
              onClick={onOpenBooking}
              className="aw-premium-cta bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold px-2.5 min-[400px]:px-3 md:px-5 min-h-[40px] md:min-h-[42px] rounded-xl shadow-md shadow-black/20 transition-all active:scale-[0.98] text-xs md:text-sm whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">احجز</span>
              <span className="hidden sm:inline">احجز رحلتك</span>
            </button>

            {/* Notification Bell — from 480px up. Below that the slot goes to the
                call button, and the drawer still opens the notification centre. */}
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={
                unreadCount > 0
                  ? `مركز الإشعارات (${unreadCount} غير مقروءة)`
                  : 'فتح مركز الإشعارات'
              }
              className="hidden min-[480px]:flex relative h-10 w-10 min-w-[40px] min-h-[40px] items-center justify-center rounded-xl border border-[#C9A96B]/30 bg-[#252525] text-[#F6F5F1] hover:border-[#C9A96B]/65 transition-colors shrink-0"
            >
              <Bell className="w-4 h-4 text-[#C9A96B]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A96B] text-[#171717] text-xs font-bold flex items-center justify-center tabular-nums shadow">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {/* Desktop Auth */}
            <div className="hidden lg:flex items-center">
              {isGoogleUser && user ? (
                <div className="flex items-center gap-2 bg-[#252525] border border-[#C9A96B]/25 px-2.5 py-1.5 rounded-xl">
                  {profilePhoto && !avatarError ? (
                    <img
                      src={profilePhoto || undefined}
                      alt={profileName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-7 h-7 rounded-full object-cover border border-[#C9A96B]/60"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#171717] border border-[#C9A96B]/40 flex items-center justify-center">
                      <UserIcon className="w-3.5 h-3.5 text-[#C9A96B]" />
                    </div>
                  )}
                  <span className="hidden xl:inline max-w-[110px] truncate text-xs font-medium text-[#F6F5F1]" title={profileName}>
                    {profileName}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="تسجيل الخروج"
                    aria-label="تسجيل الخروج"
                    className="text-[#9A9A96] hover:text-red-400 transition-colors p-1"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  onPointerDown={() => { void loadGoogleAuth(); }}
                  onFocus={() => { void loadGoogleAuth(); }}
                  aria-label={user?.isAnonymous ? 'ربط بحساب جوجل' : 'تسجيل الدخول'}
                  className="flex items-center gap-1.5 bg-[#252525] hover:bg-[#303030] text-[#F6F5F1] border border-[#C9A96B]/25 px-3.5 min-h-[42px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {user?.isAnonymous ? (
                    <Link2 className="w-4 h-4 text-[#C9A96B] shrink-0" />
                  ) : (
                    <UserIcon className="w-4 h-4 text-[#C9A96B] shrink-0" />
                  )}
                  <span>{user?.isAnonymous ? 'ربط بحساب جوجل' : 'دخول'}</span>
                </button>
              )}
            </div>

            {/* Mobile & Tablet Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-controls="mobile-navigation-dialog"
              aria-label="فتح قائمة التنقل"
              aria-expanded={mobileMenuOpen}
              className="xl:hidden w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-[#252525] border border-[#C9A96B]/30 flex items-center justify-center text-[#F6F5F1] hover:border-[#C9A96B]/60 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5 text-[#C9A96B]" />
            </button>
          </div>

        </div>
        {authNotice && (
          <div className="bg-red-500/15 border-t border-red-500/30 px-4 py-2 text-center text-xs text-red-200">
            {authNotice}
          </div>
        )}
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div id="mobile-navigation-dialog" ref={mobileMenuDialogRef} className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title" tabIndex={-1}>
          <div
            className="fixed inset-0 bg-[#171717]/80 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed top-0 bottom-0 right-0 w-[86%] max-w-sm bg-[#171717] border-l border-[#C9A96B]/25 shadow-2xl flex flex-col justify-between overflow-y-auto">
            
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-5 h-16 border-b border-[#C9A96B]/20 bg-[#252525]/60">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full">
                    <img src="/brand-emblem.webp?v=20261218" alt="" width="40" height="40" className="h-10 w-10 rounded-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,.5)]" />
                  </div>
                  <div className="min-w-0">
                    <p id="mobile-menu-title" className="text-sm font-bold text-white truncate">الوكيل لخدمات الليموزين</p>
                    <p className="font-latin text-xs text-[#C9A96B]/90 truncate" dir="ltr">Al Wakeel Limousine · Since 2014</p>
                  </div>
                </div>
                <button
                  ref={mobileMenuCloseRef}
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="w-10 h-10 rounded-xl bg-[#252525] border border-[#C9A96B]/25 flex items-center justify-center text-[#9A9A96] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Links */}
              <div className="p-5 space-y-1.5">
                <p className="font-label text-[#B7B7B7] px-2 pb-1">القائمة الرئيسية</p>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id || (item.page ? activeTab === item.page : false);
                  return (
                    <React.Fragment key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleItem(item)}
                        aria-current={isActive ? "page" : undefined}
                        className={`w-full flex items-center justify-between px-3.5 min-h-[48px] rounded-xl text-right transition-colors ${
                          isActive
                            ? 'bg-[#252525] text-[#C9A96B] border border-[#C9A96B]/35 font-semibold'
                            : 'text-[#F6F5F1] hover:bg-[#252525]/60 border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-sm">
                          {Icon && <Icon className="w-4 h-4 text-[#C9A96B] shrink-0" />}
                          <span>{item.label}</span>
                        </span>
                        <ChevronLeft className={`w-4 h-4 ${isActive ? 'text-[#C9A96B]' : 'text-[#9A9A96]/60'}`} />
                      </button>
                      {/* The destinations sit with the service categories, so the
                          rest of the menu keeps its order. */}
                      {item.id === 'fleet' && destinationsGroup}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Drawer Primary CTA & Phone */}
              <div className="px-5 py-4 border-t border-[#C9A96B]/15 space-y-3">
                <PWAInstallButton className="w-full justify-center min-h-[44px] text-sm" />

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenBooking();
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold text-sm shadow-lg"
                >
                  احجز رحلتك
                </button>

                <a
                  href={COMPANY_WHATSAPP_URL}
                  className="w-full min-h-[46px] rounded-xl bg-[#252525] border border-[#C9A96B]/25 px-4 flex items-center justify-between text-sm text-[#F6F5F1]"
                >
                  <span className="flex items-center gap-2 text-[#B7B7B7]">
                    <MessageCircle className="w-4 h-4 text-[#C9A96B]" />
                    <span>واتساب</span>
                  </span>
                  <span dir="ltr" className="font-latin font-semibold text-[#C9A96B]">WA</span>
                </a>

                <a
                  href={COMPANY_TEL_HREF}
                  className="w-full min-h-[46px] rounded-xl bg-[#252525] border border-[#C9A96B]/25 px-4 flex items-center justify-between text-sm text-[#F6F5F1]"
                >
                  <span className="flex items-center gap-2 text-[#B7B7B7]">
                    <PhoneCall className="w-4 h-4 text-[#C9A96B]" />
                    <span>مكتب الحجز</span>
                  </span>
                  <span>اتصل بنا</span>
                </a>
              </div>
            </div>

            {/* Customer Account Footer */}
            <div className="p-5 border-t border-[#C9A96B]/20 bg-[#252525]/40 space-y-2.5">
              {isGoogleUser && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setNotificationsOpen(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl px-3.5 py-2 bg-[#171717] hover:bg-[#252525] border border-[#C9A96B]/25 flex items-center justify-between text-xs font-semibold text-[#F6F5F1]"
                >
                  <span className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#C9A96B]" />
                    <span>مركز الإشعارات</span>
                  </span>
                  {unreadCount > 0 ? (
                    <span className="rounded-full bg-[#C9A96B] px-2 py-0.5 text-xs font-bold text-[#171717] tabular-nums">
                      {unreadCount} غير مقروء
                    </span>
                  ) : (
                    <span className="text-xs text-[#9A9A96]">مقروء</span>
                  )}
                </button>
              )}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  aria-label="فتح حسابي"
                  aria-current={activeTab === 'profile' ? 'page' : undefined}
                  className="flex-1 min-w-0 min-h-[58px] rounded-xl px-3 py-2 bg-[#252525] hover:bg-[#303030] border border-[#C9A96B]/25 hover:border-[#C9A96B]/50 flex items-center gap-3 text-right transition-colors"
                >
                  {isGoogleUser && profilePhoto && !avatarError ? (
                    <img
                      src={profilePhoto}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-10 h-10 rounded-full object-cover border border-[#C9A96B]/60 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#171717] border border-[#C9A96B]/40 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4 text-[#C9A96B]" />
                    </div>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">حسابي</span>
                    <span className="block text-xs text-[#9A9A96] truncate">
                      {isGoogleUser && user ? profileName : 'الملف الشخصي وإدارة حساب العميل'}
                    </span>
                  </span>
                  <ChevronLeft className="w-4 h-4 text-[#C9A96B] shrink-0" />
                </button>
                {isGoogleUser && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="تسجيل الخروج"
                    aria-label="تسجيل الخروج"
                    className="w-10 h-10 rounded-xl bg-[#171717] border border-[#C9A96B]/20 text-[#9A9A96] hover:text-red-300 flex items-center justify-center shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Credential Already In Use Conflict Dialog */}
      {authConflictOpen && (
        <div ref={authConflictDialogRef} tabIndex={-1} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101010]/85 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="google-account-conflict-title">
          <div className="bg-[#252525] border border-[#C9A96B]/35 rounded-3xl p-6 sm:p-7 max-w-md w-full space-y-4 text-right shadow-2xl text-[#F6F5F1]">
            <div className="flex items-center gap-2.5 text-[#C9A96B]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 id="google-account-conflict-title" className="font-card-heading text-white">حساب جوجل مسجل مسبقاً</h3>
            </div>
            <p className="font-sub text-[#F6F5F1]/90 leading-relaxed">
              حساب جوجل الذي اخترته مرتبط بحساب عميل سابق ولا يمكن دمجه تلقائياً مع جلسة الضيف الحالية. يمكنك التبديل إلى حسابك المسجل (وستبقى حجوزات جلسة الضيف محفوظة على متصفحك الحالي فقط ما لم تنشئ حجزاً من داخل الحساب المسجل) أو البقاء في جلسة الضيف الحالية.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                ref={authConflictCloseRef}
                type="button"
                onClick={handleSwitchToExistingGoogle}
                className="flex-1 min-h-[44px] rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#171717] font-bold text-sm px-4 disabled:opacity-50"
              >
                التبديل لحساب جوجل المسجل
              </button>
              <button
                type="button"
                onClick={() => setAuthConflictOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#171717] border border-[#C9A96B]/25 text-[#9A9A96] hover:text-white text-sm px-4"
              >
                البقاء في الجلسة الحالية
              </button>
            </div>
          </div>
        </div>
      )}
      {notificationsOpen && (
        <React.Suspense fallback={null}>
          <LazyNotificationCenter
            isOpen={notificationsOpen}
            onClose={closeNotifications}
            onOpenDrawer={() => setNotificationsOpen(true)}
            onNavigateTarget={(target) => handleNav(target)}
          />
        </React.Suspense>
      )}
    </>
  );
};
