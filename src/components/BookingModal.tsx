import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PlaceAutocomplete } from './DeferredPlaceAutocomplete';
import { ArabicTimeField } from './ArabicTimeField';
import { ArabicDateField } from './ArabicDateField';
import { BookingShareButton } from './BookingShareButton';
import { describePendingBookingNotice } from '../lib/pendingBookingNotice';
import { COMPANY_ADDRESS_AR, COMPANY_SHORT_NAME_AR } from '../lib/companyInfo';
import { countLuggageAr, countPassengersAr } from '../lib/arabicCounts';
import { routeLocationNotice, isPricedLocation, type RouteLocationNotice } from '../lib/routeLocationNotice';

/** One inline notice shape for the booking form: amber for a suggestion, gold for a state change. */
function BookingNotice({ tone = 'amber', action, onClose, closeLabel, children }: {
  tone?: 'amber' | 'gold';
  action?: React.ReactNode;
  onClose: () => void;
  closeLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-start gap-2 rounded-xl border bg-[#101010] px-3 py-2 text-xs leading-relaxed text-[#DFC89B] ${tone === 'amber' ? 'border-amber-400/70' : 'border-[#C9A96B]/60'}`}
    >
      <span className="flex-1">{children}</span>
      {action}
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="shrink-0 -my-1 grid h-8 w-8 place-items-center rounded-lg text-[#9A9A96] hover:text-white hover:bg-white/5 transition-colors"
      >
        ×
      </button>
    </div>
  );
}

/**
 * Two facts a first-time customer needs before pressing send. Payment terms are
 * deliberately absent: they are not ours to promise in the form.
 */
function ReassuranceLines() {
  const lines = ['السعر شامل رسوم الطريق ودخول المطار', 'السيارة خاصة بكم وغير مشتركة مع ركاب آخرين'];
  return (
    <ul className="space-y-1.5 rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3.5 py-2.5">
      {lines.map((line) => (
        <li key={line} className="flex items-start gap-2 text-xs leading-relaxed text-[#DFC89B]">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A96B]" aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The customer-visible half of the pending-booking queue. It reports what the
 * queue already does; it never sends or retries anything itself.
 */
function PendingBookingNoticeCard({ entry, onDismiss }: {
  entry: { abandoned: boolean };
  onDismiss: () => void;
}) {
  const notice = describePendingBookingNotice(entry);
  return (
    <div
      role="status"
      aria-live="polite"
      data-pending-booking-notice
      className="rounded-2xl border border-[#C9A96B]/45 bg-[#101010] p-3.5"
    >
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC89B]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-6 text-[#F6F5F1]">{notice.text}</p>
          {!notice.promisesAutomaticSend && (
            <p className="mt-1 text-xs leading-6 text-[#B7B7B7]">
              لو حابب تطمن، كلّمنا على <span>مساعدة في الحجز</span>
            </p>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="mt-2 min-h-[36px] rounded-lg border border-white/10 px-3 text-xs text-[#B7B7B7] hover:text-white"
          >
            تجاهل
          </button>
        </div>
      </div>
    </div>
  );
}
import { PricingRule, ServiceCategoryKey } from '../types';
import { auth, signInAnonymously } from '../lib/firebaseAuth';
import { requestAccountSession } from '../lib/firebaseSession';
import { db, doc, setDoc } from '../lib/firebaseFirestore';
import { formatEgp } from '../lib/currency';
import {
  X,
  User as UserIcon,
  Car,
  Check,
  AlertCircle,
  ArrowLeft,
  Edit3,
  ExternalLink,
  CheckCircle2,
  Plus,
  Minus,
  Send,
  Info,
} from 'lucide-react';
import {
  FlightIcon,
  LuggageIcon,
  PassengerIcon,
  PhoneIcon,
  PlacePinIcon,
  RoundTripIcon,
  TripDateIcon,
  TripTimeIcon,
} from './icons/SiteIcons';
import {
  DAILY_RENTAL_PACKAGES,
  OFFICIAL_TEL_HREF,
  OFFICIAL_WHATSAPP_NUMBER,
  QUOTE_REVIEW_MESSAGE_AR,
  SERVICE_CATEGORIES,
  STANDARD_JOURNEY_LOCATIONS,
  DailyRentalPackageId,
  allocateVehicleForTrip,
  getDailyRentalPackage,
  buildDailyRentalWhatsAppMessage,
  buildDailyRentalWhatsAppUrl,
  evaluateVehicleCapacity,
  getLocalDateInputValue,
  isAirportLocation,
  syncTripTypeWithRoute,
} from '../lib/bookingEngine';
import { describeVerifiedFleetImageAlt, REPRESENTATIVE_IMAGES_BY_MODEL_ID } from '../data/verifiedFleet';
import { BOOKING_DRAFT_TTL_MS, isBookingDraftExpiryValid, toPersistedBookingDraft } from '../lib/bookingDraft';
import { buildCustomerDirectoryProfile, buildDailyRentalBookingRecord, buildTransferBookingRecord } from '../lib/bookingRecord';
import { BOOKING_CONSENT_VERSION, createServerAuthoritativeBooking } from '../lib/bookingApi';
import {
  TRIP_TYPE_OPTIONS,
  BOOKING_PREPARED_INSTRUCTION_AR,
  BOOKING_OPEN_FAILED_INSTRUCTION_AR,
  WhatsAppBookingFormData,
  BookingValidationErrors,
  TripTypeOption,
  computeBookingPricingSummary,
  hasConfirmedPaxAndLuggage,
  isCoreOutboundTripReady,
  normalizeTripType,
  isValidPhoneInput,
  validateSectionB,
  validateSectionC,
  validateWhatsAppBookingForm,
  buildStructuredWhatsAppBookingMessage,
  buildWhatsAppClickToChatUrl,
  buildWhatsAppWebFallbackUrl,
  formatArabicLongDate,
  formatReadableDate,
  formatReadableTime,
  inferTripTypeFromRoute,
  parseStrictInt,
} from '../lib/whatsappBooking';

export type BookingFlowMode = 'transfer' | 'daily_rental';

interface BookingModalProps {
  isOpen: boolean;
  /** 'inline' embeds the same form in the page; 'dialog' floats it over the page. */
  presentation?: 'inline' | 'dialog';
  /** In inline mode this is the same form presented full screen over the page. */
  expanded?: boolean;
  onClose: () => void;
  pricingRules: PricingRule[];
  initialBookingMode?: BookingFlowMode;
  preselectedDailyPackageId?: DailyRentalPackageId | null;
  preselectedOrigin?: string | null;
  preselectedDestination?: string | null;
  preselectedOriginCity?: string | null;
  preselectedDestinationCity?: string | null;
  preselectedDate?: string | null;
  preselectedTime?: string | null;
  preselectedPassengers?: number | null;
  preselectedLuggage?: number | null;
  preselectedCategory?: ServiceCategoryKey | null;
  openTriggerNonce?: number;
  onBookingSubmitted?: () => void;
}

const DRAFT_STORAGE_KEY = 'alwakeel_booking_draft_v4';
const SUBMISSION_STORAGE_KEY = DRAFT_STORAGE_KEY + '_submission_id_' + BOOKING_CONSENT_VERSION;

const QUICK_LOCATIONS = [
  'الإسكندرية',
  'الساحل الشمالي / مارينا',
];

const AIRPORT_LOCATION_OPTIONS = STANDARD_JOURNEY_LOCATIONS.filter((location) => location.isAirport);

function AirportLocationSelect({
  id,
  value,
  onChange,
  placeholder,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
}) {
  const selectedAirport = AIRPORT_LOCATION_OPTIONS.some((airport) => airport.labelAr === value)
    ? value
    : '';
  return (
    <select
      id={id}
      value={selectedAirport}
      onChange={(event) => onChange(event.target.value)}
      aria-label={placeholder}
      className={className}
    >
      <option value="">{placeholder}</option>
      {AIRPORT_LOCATION_OPTIONS.map((airport) => (
        <option key={airport.id} value={airport.labelAr}>{airport.labelAr}</option>
      ))}
    </select>
  );
}

const DEFAULT_FORM_DATA: WhatsAppBookingFormData = {
  tripType: 'توصيل إلى المطار',
  pickupLocation: '',
  dropoffLocation: '',
  pickupCity: '',
  dropoffCity: '',
  tripDate: '',
  tripTime: '',
  isSpecialOccasionBooking: false,
  occasionType: '',
  occasionDetails: '',
  airline: '',
  flightNumber: '',
  hasReturnTrip: false,
  returnDate: '',
  returnTime: '',
  returnPickupLocation: '',
  returnDropoffLocation: '',
  returnPickupCity: '',
  returnDropoffCity: '',
  returnUseDifferentCategory: false,
  returnServiceCategory: null,
  // One passenger and no bags is the honest starting point: it is the smallest
  // real trip, so the form opens on the fare the customer will actually be
  // charged instead of «عرض سعر» until he touches a counter. He changes the
  // counts for a bigger party and the price follows.
  passengersCount: '1',
  luggageCount: '0',
  serviceCategory: null,
  fullName: '',
  phone: '',
};

const QUICK_CITY_MARKERS: Array<[string, string]> = [
  ['القاهرة', 'القاهرة'],
  ['سفنكس', 'الجيزة'],
  ['العلمين', 'العلمين'],
  ['الساحل', 'الساحل الشمالي'],
  ['برج العرب', 'برج العرب'],
  ['الإسكندرية', 'الإسكندرية'],
  ['الاسكندرية', 'الإسكندرية'],
  ['اسكندرية', 'الإسكندرية'],
];

/**
 * The city a typed place names. A text that could be more than one city gives
 * nothing back: the form asks the customer to pick from the list instead of
 * guessing which city they meant.
 */
function getQuickLocationCity(value: string): string {
  const cities = new Set<string>();
  for (const [marker, city] of QUICK_CITY_MARKERS) {
    if (value.includes(marker)) cities.add(city);
  }
  return cities.size === 1 ? [...cities][0] : '';
}

function sanitizeIntegerInput(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

function normalizeAirportRouteDirection(formData: WhatsAppBookingFormData): WhatsAppBookingFormData {
  const isPickupAirport = isAirportLocation(formData.pickupLocation);
  const isDropoffAirport = isAirportLocation(formData.dropoffLocation);
  const shouldReverse =
    (formData.tripType === 'استقبال من المطار' && isDropoffAirport && !isPickupAirport) ||
    (formData.tripType === 'توصيل إلى المطار' && isPickupAirport && !isDropoffAirport);

  if (!shouldReverse) return formData;

  return {
    ...formData,
    pickupLocation: formData.dropoffLocation,
    pickupCity: formData.dropoffCity || '',
    pickupLatitude: formData.dropoffLatitude,
    pickupLongitude: formData.dropoffLongitude,
    dropoffLocation: formData.pickupLocation,
    dropoffCity: formData.pickupCity || '',
    dropoffLatitude: formData.pickupLatitude,
    dropoffLongitude: formData.pickupLongitude,
  };
}

function loadSessionDraft(): { formData: WhatsAppBookingFormData } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      formData?: Partial<WhatsAppBookingFormData>;
      step?: number;
      expiresAt?: number;
    };
    if (!parsed || !parsed.formData || !isBookingDraftExpiryValid(parsed.expiresAt)) {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      return null;
    }

    const merged: WhatsAppBookingFormData = {
      ...DEFAULT_FORM_DATA,
      ...parsed.formData,

      // Older drafts predate geocoded city metadata. Infer only from known shortcuts;
      // never carry the defaults onto an unrelated free-text address.
      pickupCity: typeof parsed.formData.pickupCity === 'string'
        ? parsed.formData.pickupCity
        : getQuickLocationCity(String(parsed.formData.pickupLocation ?? DEFAULT_FORM_DATA.pickupLocation)),
      dropoffCity: typeof parsed.formData.dropoffCity === 'string'
        ? parsed.formData.dropoffCity
        : getQuickLocationCity(String(parsed.formData.dropoffLocation ?? DEFAULT_FORM_DATA.dropoffLocation)),
      returnPickupCity: typeof parsed.formData.returnPickupCity === 'string'
        ? parsed.formData.returnPickupCity
        : getQuickLocationCity(String(parsed.formData.returnPickupLocation ?? '')),
      returnDropoffCity: typeof parsed.formData.returnDropoffCity === 'string'
        ? parsed.formData.returnDropoffCity
        : getQuickLocationCity(String(parsed.formData.returnDropoffLocation ?? '')),
      tripType: normalizeTripType(parsed.formData.tripType),
      passengersCount:
        typeof parsed.formData.passengersCount === 'string'
          ? sanitizeIntegerInput(parsed.formData.passengersCount)
          : '',
      luggageCount:
        typeof parsed.formData.luggageCount === 'string'
          ? sanitizeIntegerInput(parsed.formData.luggageCount)
          : '',
    };

    // Migrate the former implicit Alexandria to Borg El Arab route to empty endpoints.
    // Explicit customer routes and saved custom routes are preserved.
    if (
      merged.pickupLocation.trim() === 'الإسكندرية' &&
      merged.dropoffLocation.trim() === 'مطار برج العرب الدولي' &&
      merged.pickupCity === 'الإسكندرية' &&
      merged.dropoffCity === 'برج العرب'
    ) {
      merged.pickupLocation = '';
      merged.dropoffLocation = '';
      merged.pickupCity = '';
      merged.dropoffCity = '';
      delete merged.pickupLatitude;
      delete merged.pickupLongitude;
      delete merged.dropoffLatitude;
      delete merged.dropoffLongitude;
    }

    // Legacy airline text is not trusted; the lazy catalog resolves the company from the flight number after restore.
    merged.airline = '';

    Object.assign(merged, normalizeAirportRouteDirection(merged));

    const { confirmed, passengersCount, luggageCount } = hasConfirmedPaxAndLuggage(merged);
    if (confirmed && passengersCount !== null && luggageCount !== null) {
      const enforced = evaluateVehicleCapacity({
        passengersCount,
        luggageCount,
        preferredCategory: merged.serviceCategory,
      });
      merged.serviceCategory = enforced.effectiveCategory;

      const returnEnforced = evaluateVehicleCapacity({
        passengersCount,
        luggageCount,
        preferredCategory: merged.returnServiceCategory,
      });
      merged.returnServiceCategory = returnEnforced.effectiveCategory;
    }

    return { formData: merged };
  } catch {
    return null;
  }
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  presentation = 'dialog',
  expanded = false,
  onClose,
  pricingRules,
  initialBookingMode = 'transfer',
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
  openTriggerNonce = 0,
  onBookingSubmitted,
}) => {
  const initialDraft = useMemo(() => loadSessionDraft(), []);
  // Inline: the form lives in the page. «expanded» lifts that very same form over the page.
  const isInline = presentation === 'inline';
  const dialogMode = isInline ? expanded : true;

  const [bookingMode, setBookingMode] = useState<BookingFlowMode>(initialBookingMode);
  const [formData, setFormData] = useState<WhatsAppBookingFormData>(
    initialDraft?.formData || DEFAULT_FORM_DATA
  );
  const [flightLookup, setFlightLookup] = useState<{
    status: 'empty' | 'incomplete' | 'invalid' | 'unknown' | 'known';
    iata?: string;
    airline?: { nameAr: string; iata: string; icao: string } | null;
  }>({ status: 'empty' });

  // Load the airline catalog only when a flight number is entered. This keeps
  // the booking form's initial chunk within its strict raw/gzip budget.
  useEffect(() => {
    let cancelled = false;
    const rawFlightNumber = formData.flightNumber;
    if (!rawFlightNumber.trim()) {
      setFlightLookup({ status: 'empty' });
      setFormData((previous) => previous.airline ? { ...previous, airline: '' } : previous);
      return () => { cancelled = true; };
    }

    setFlightLookup({ status: 'empty' });
    import('../data/airlineCatalog').then(({ lookupAirlineByFlightNumber }) => {
      if (cancelled) return;
      const result = lookupAirlineByFlightNumber(rawFlightNumber);
      setFlightLookup(result);
      setFormData((previous) => previous.flightNumber === rawFlightNumber
        ? { ...previous, airline: result.status === 'known' ? result.airline.nameAr : '' }
        : previous);
    }).catch(() => {
      if (!cancelled) {
        setFlightLookup({ status: 'invalid' });
        setFormData((previous) => previous.flightNumber === rawFlightNumber
          ? { ...previous, airline: '' }
          : previous);
      }
    });

    return () => { cancelled = true; };
  }, [formData.flightNumber]);
  const [errors, setErrors] = useState<BookingValidationErrors>({});

  // Daily Rental State (preserved functional flow)
  const [dailyPackageId, setDailyPackageId] = useState<DailyRentalPackageId>('daily-rental-8h');
  const [dailyUsageDate, setDailyUsageDate] = useState<string>('');
  const [dailyStartTime, setDailyStartTime] = useState<string>('');
  const [dailyName, setDailyName] = useState<string>('');
  const [dailyPhone, setDailyPhone] = useState<string>('');
  const [dailyNotes, setDailyNotes] = useState<string>('');
  const [dailyErrors, setDailyErrors] = useState<Record<string, string>>({});
  const [dailyPage, setDailyPage] = useState<1 | 2>(1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const submissionLockRef = useRef(false);
  const pendingSubmissionIdResetRef = useRef(false);
  const submissionBookingIdRef = useRef<string | null>(null);
  // Set while a refused endpoint change (airport to airport) is on screen, so the
  // rejected place never writes its city or coordinates into the form.
  const rejectedEndpointRef = useRef(false);
  const getStableSubmissionBookingId = () => {
    if (submissionBookingIdRef.current) return submissionBookingIdRef.current;
    try { submissionBookingIdRef.current = window.sessionStorage.getItem(SUBMISSION_STORAGE_KEY); } catch {}
    if (!submissionBookingIdRef.current) {
      submissionBookingIdRef.current = doc(db, 'bookings', crypto.randomUUID()).id;
      try { window.sessionStorage.setItem(SUBMISSION_STORAGE_KEY, submissionBookingIdRef.current); } catch {}
    }
    return submissionBookingIdRef.current;
  };

  const resetSubmissionBookingId = () => {
    if (submissionLockRef.current) {
      pendingSubmissionIdResetRef.current = true;
      return;
    }
    submissionBookingIdRef.current = null;
    try { window.sessionStorage.removeItem(SUBMISSION_STORAGE_KEY); } catch { /* ignore */ }
  };

  const releaseSubmissionLock = () => {
    submissionLockRef.current = false;
    if (pendingSubmissionIdResetRef.current) {
      pendingSubmissionIdResetRef.current = false;
      submissionBookingIdRef.current = null;
      try { window.sessionStorage.removeItem(SUBMISSION_STORAGE_KEY); } catch { /* ignore */ }
    }
    setIsSubmitting(false);
  };
  const [page, setPage] = useState<1 | 2 | 3>(1);
  const [pendingBooking, setPendingBooking] = useState<{ bookingId: string; abandoned: boolean } | null>(null);

  // boot-recovery reloads on a missing chunk after a deploy; it must not do that
  // while this form is open, or the typed booking disappears with the reload.
  useEffect(() => {
    try { window.sessionStorage.setItem('aw-form-open', '1'); } catch { /* storage unavailable */ }
    return () => {
      try { window.sessionStorage.removeItem('aw-form-open'); } catch { /* storage unavailable */ }
    };
  }, []);
  const [preparedSubmission, setPreparedSubmission] = useState<{
    mode: BookingFlowMode;
    bookingId: string;
    waUrl: string;
    waWebUrl: string;
    openedProgrammatically: boolean;
    persistenceWarning?: string | null;
    confirmed?: boolean;
  } | null>(null);
  // When a change of passengers or bags makes the chosen category impossible, the
  // form moves to a category that fits and says so in one line, instead of
  // swapping the choice and the price silently.
  const [capacityNotice, setCapacityNotice] = useState<{
    from: ServiceCategoryKey;
    passengersCount: number;
    luggageCount: number;
    allowedCategories: ServiceCategoryKey[];
  } | null>(null);
  // One notice slot: the route's service-type suggestion (needs approval) and the
  // vehicle category handed back when the numbers fit it again.
  const [formNotice, setFormNotice] = useState<{ text: string; gold?: boolean; tripType?: TripTypeOption } | null>(null);
  // The category the customer had before a passenger count forced a bigger one.
  const autoCategoryRef = useRef<{ from: ServiceCategoryKey; to: ServiceCategoryKey } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ formData: toPersistedBookingDraft(formData), expiresAt: Date.now() + BOOKING_DRAFT_TTL_MS }));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData]);

  useEffect(() => {
    if (!isOpen) return;

    if (preparedSubmission?.confirmed) {
      submissionBookingIdRef.current = null;
      try { window.sessionStorage.removeItem(SUBMISSION_STORAGE_KEY); } catch {}
      setFormData(DEFAULT_FORM_DATA);
      setDailyPackageId('daily-rental-8h');
      setDailyUsageDate('');
      setDailyStartTime('');
      setDailyName('');
      setDailyPhone('');
      setDailyNotes('');
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage access errors; the in-memory form is still reset.
      }
    }

    setBookingMode(initialBookingMode);
    setPage(1);
    setDailyPage(1);
    setErrors({});
    setDailyErrors({});
    setSubmissionError(null);
    setPreparedSubmission(null);
    setIsSubmitting(false);

    const hasExplicitRoute = Boolean(preselectedOrigin || preselectedDestination);

    setFormData((prev) => {
      const nextOrigin = preselectedOrigin || prev.pickupLocation || '';
      const nextDest = preselectedDestination || prev.dropoffLocation || '';
      const nextTripType = hasExplicitRoute
        ? inferTripTypeFromRoute(nextOrigin, nextDest)
        : prev.tripType;

      const nextPaxStr =
        preselectedPassengers && preselectedPassengers >= 1
          ? String(preselectedPassengers)
          : prev.passengersCount;

      const paxNum = parseStrictInt(nextPaxStr);
      const bagsNum = parseStrictInt(prev.luggageCount);
      let nextCategory: ServiceCategoryKey | null =
        preselectedCategory ?? (openTriggerNonce > 0 ? null : prev.serviceCategory);

      if (paxNum !== null && paxNum >= 1 && bagsNum !== null && bagsNum >= 0) {
        nextCategory = evaluateVehicleCapacity({
          passengersCount: paxNum,
          luggageCount: preselectedLuggage ?? bagsNum ?? 0,
          preferredCategory: nextCategory,
        }).effectiveCategory;
      }

      return {
        ...prev,
        ...(preselectedOrigin ? { pickupLatitude: undefined, pickupLongitude: undefined } : {}),
        ...(preselectedDestination ? { dropoffLatitude: undefined, dropoffLongitude: undefined } : {}),
        tripType: nextTripType,
        pickupLocation: nextOrigin,
        dropoffLocation: nextDest,
        pickupCity: preselectedOrigin ? (preselectedOriginCity || getQuickLocationCity(nextOrigin)) : (prev.pickupCity || ''),
        dropoffCity: preselectedDestination ? (preselectedDestinationCity || getQuickLocationCity(nextDest)) : (prev.dropoffCity || ''),
        tripDate: preselectedDate || prev.tripDate,
        tripTime: preselectedTime || prev.tripTime,
        passengersCount: nextPaxStr,
        luggageCount: preselectedLuggage !== null && preselectedLuggage !== undefined ? String(preselectedLuggage) : prev.luggageCount,
        serviceCategory: nextCategory,
      };
    });

    if (preselectedDailyPackageId) {
      setDailyPackageId(preselectedDailyPackageId);
    }
    if (preselectedDate) setDailyUsageDate(preselectedDate);
    if (preselectedTime) setDailyStartTime(preselectedTime);
  }, [
    isOpen,
    openTriggerNonce,
    initialBookingMode,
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
  ]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const bookingScrollRef = useRef<HTMLDivElement>(null);
  // The confirmation card is what the customer must see after sending, so it is
  // scrolled into view by itself.
  const confirmationRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!dialogMode) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusFrame = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (!dialog || dialog.contains(document.activeElement)) return;

      const visibleFields = Array.from(
        dialog.querySelectorAll<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled])')
      ).filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);
      const firstFocusable = Array.from(
        dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).find((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);

      (visibleFields[0] || firstFocusable || dialog).focus();
    });

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      const visibleFocusable = Array.from(focusable || []).filter((element) =>
        element.getAttribute('aria-hidden') !== 'true' &&
        element.tabIndex >= 0 &&
        element.getClientRects().length > 0
      );

      if (!visibleFocusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const first = visibleFocusable[0];
      const last = visibleFocusable[visibleFocusable.length - 1];

      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', handleDialogKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [dialogMode]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      // One page now: every opening starts at the top of the form.
      bookingScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, bookingMode]);

  // After a booking is recorded the customer must land on the confirmation card,
  // which carries the order number. It sits at the top of the form in dialog mode
  // and in the page in the inline form, so both are covered by scrolling it in.
  useEffect(() => {
    if (!preparedSubmission?.bookingId) return;
    const frame = window.requestAnimationFrame(() => {
      confirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [preparedSubmission?.bookingId]);

  // The embedded form never places the caret by itself. It mounts as the reader
  // scrolls near it, and focusing a field at that moment scrolls the field into
  // view (and opens the keyboard on a phone), which is exactly what used to
  // yank the page back up over the booking form. The customer taps the field
  // they want; nothing is focused, scrolled or expanded until they do.

  const pricingSummary = useMemo(
    () => computeBookingPricingSummary(formData, pricingRules),
    [formData, pricingRules]
  );

  // A leg whose words name no city yet cannot be priced: the form asks for the
  // list. A real city with no published fare keeps the quote wording.
  const addressNeedsPick = (label: string, city = '') => !isPricedLocation(label, city) && !city;
  const outboundAddressOpen = useMemo(
    () =>
      addressNeedsPick(formData.pickupLocation, formData.pickupCity) ||
      addressNeedsPick(formData.dropoffLocation, formData.dropoffCity),
    [formData.pickupLocation, formData.dropoffLocation, formData.pickupCity, formData.dropoffCity]
  );
  const returnAddressOpen = useMemo(
    () =>
      addressNeedsPick(formData.returnPickupLocation, formData.returnPickupCity) ||
      addressNeedsPick(formData.returnDropoffLocation, formData.returnDropoffCity),
    [formData.returnPickupLocation, formData.returnDropoffLocation, formData.returnPickupCity, formData.returnDropoffCity]
  );

  // Synchronize effective category whenever central capacity matrix changes
  useEffect(() => {
    if (!pricingSummary.countsConfirmed || !pricingSummary.outboundCapacity) return;

    const cap = pricingSummary.outboundCapacity;
    const needCategoryFix = formData.serviceCategory !== cap.effectiveCategory;

    const retCap = pricingSummary.returnCapacity;
    const needRetCategoryFix =
      Boolean(retCap) &&
      formData.returnUseDifferentCategory &&
      formData.returnServiceCategory !== retCap!.effectiveCategory;

    if (needCategoryFix || needRetCategoryFix) {
      setFormData((prev) => ({
        ...prev,
        serviceCategory: cap.effectiveCategory,
        returnServiceCategory:
          needRetCategoryFix && retCap ? retCap.effectiveCategory : prev.returnServiceCategory,
      }));
    }
  }, [
    formData.serviceCategory,
    formData.returnUseDifferentCategory,
    formData.returnServiceCategory,
    pricingSummary,
  ]);

  const handleEndpointChange = (
    field: 'pickupLocation' | 'dropoffLocation' | 'returnPickupLocation' | 'returnDropoffLocation',
    value: string
  ) => {
    const oppositeField = field === 'pickupLocation' ? 'dropoffLocation'
      : field === 'dropoffLocation' ? 'pickupLocation'
      : field === 'returnPickupLocation' ? 'returnDropoffLocation'
      : 'returnPickupLocation';
    if (isAirportLocation(formData[oppositeField]) && isAirportLocation(value)) {
      // The change is refused whole: the field keeps the route it had, the city
      // that route was priced from stays, and no coordinate from the refused
      // place is written. A half-applied change showed one route with another
      // route's price.
      rejectedEndpointRef.current = true;
      setErrors((previous) => ({ ...previous, [field]: 'لا يجوز الحجز من مطار إلى مطار؛ يجب أن تكون إحدى الجهتين مدينة أو عنوانًا غير مطار.' }));
      return false;
    }
    rejectedEndpointRef.current = false;
    updateField(field, value);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    return true;
  };

  const updateField = <K extends keyof WhatsAppBookingFormData>(
    field: K,
    value: WhatsAppBookingFormData[K]
  ) => {
    resetSubmissionBookingId();
    let restoreCategory: ServiceCategoryKey | null = null;
    // A capacity change that drops the chosen category is explained once, on the
    // category step. Choosing a category by hand clears the note.
    if (field === 'passengersCount' || field === 'luggageCount') {
      const nextPax = parseStrictInt(field === 'passengersCount' ? String(value) : formData.passengersCount);
      const nextBags = parseStrictInt(field === 'luggageCount' ? String(value) : formData.luggageCount);
      // The form shows an effective category even before the customer picks one
      // (the sedan default), so that is the category a capacity change takes away.
      const previousCategory =
        formData.serviceCategory ??
        (pricingSummary.countsConfirmed && pricingSummary.outboundCapacity
          ? pricingSummary.outboundCapacity.effectiveCategory
          : null);
      if (nextPax !== null && nextPax >= 1 && nextBags !== null && nextBags >= 0 && previousCategory) {
        const allocation = allocateVehicleForTrip({
          passengersCount: nextPax,
          luggageCount: nextBags,
          preferredCategory: previousCategory,
        });
        if (allocation.effectiveCategory !== previousCategory) {
          autoCategoryRef.current = { from: previousCategory, to: allocation.effectiveCategory };
          setCapacityNotice({
            from: previousCategory,
            passengersCount: nextPax,
            luggageCount: nextBags,
            allowedCategories: allocation.allowedCategories,
          });
        } else {
          // The category did not change: keep the note while the trip still cannot
          // use the category it lost, and drop it once the numbers fit again.
          setCapacityNotice((current) => {
            if (!current) return null;
            const fitsLostCategory = allocateVehicleForTrip({
              passengersCount: nextPax,
              luggageCount: nextBags,
              preferredCategory: current.from,
            }).effectiveCategory === current.from;
            return fitsLostCategory ? null : current;
          });
        }
      }
    }
    if (field === 'serviceCategory') {
      setCapacityNotice(null);
      autoCategoryRef.current = null;
      setFormNotice((current) => (current?.tripType ? current : null));
    }
    if (field === 'passengersCount' || field === 'luggageCount') {
      const nextPaxValue = parseStrictInt(field === 'passengersCount' ? sanitizeIntegerInput(String(value)) : formData.passengersCount);
      const nextBagsValue = parseStrictInt(field === 'luggageCount' ? sanitizeIntegerInput(String(value)) : formData.luggageCount);
      const forced = autoCategoryRef.current;
      if (forced && nextPaxValue !== null && nextPaxValue >= 1 && nextBagsValue !== null && nextBagsValue >= 0) {
        const fitsAgain = allocateVehicleForTrip({
          passengersCount: nextPaxValue,
          luggageCount: nextBagsValue,
          preferredCategory: forced.from,
        }).effectiveCategory === forced.from;
        if (fitsAgain) {
          restoreCategory = forced.from;
          autoCategoryRef.current = null;
          setFormNotice({
            gold: true,
            text: `رجّعنا فئة العربية إلى ${SERVICE_CATEGORIES[forced.from].titleAr} لأن عدد الركاب والحقائب بقى يناسبها.`,
          });
        }
      }
    }
    if (field === 'pickupLocation' || field === 'dropoffLocation') {
      const nextOrigin = field === 'pickupLocation' ? String(value) : formData.pickupLocation;
      const nextDestination = field === 'dropoffLocation' ? String(value) : formData.dropoffLocation;
      const suggested = syncTripTypeWithRoute(formData.tripType, nextOrigin, nextDestination);
      setFormNotice(
        suggested === formData.tripType
          ? null
          : { text: `العنوان اللي كتبته يبان إنه «${suggested}». نحوّل نوع الخدمة؟`, tripType: suggested as TripTypeOption }
      );
    }
    setFormData((prev) => {
      const next: WhatsAppBookingFormData = { ...prev, [field]: value };

      const coordinateFieldsByLocation: Partial<Record<keyof WhatsAppBookingFormData, (keyof WhatsAppBookingFormData)[]>> = {
        pickupLocation: ['pickupLatitude', 'pickupLongitude'],
        dropoffLocation: ['dropoffLatitude', 'dropoffLongitude'],
        returnPickupLocation: ['returnPickupLatitude', 'returnPickupLongitude'],
        returnDropoffLocation: ['returnDropoffLatitude', 'returnDropoffLongitude'],
      };
      coordinateFieldsByLocation[field]?.forEach((coordinateField) => { delete next[coordinateField]; });
      // The city follows what was typed when the words name exactly one city,
      // so a typed «مطار القاهرة» or «الإسكندرية» can be priced without a tap.
      if (field === 'pickupLocation') next.pickupCity = getQuickLocationCity(String(value));
      else if (field === 'dropoffLocation') next.dropoffCity = getQuickLocationCity(String(value));
      else if (field === 'returnPickupLocation') next.returnPickupCity = getQuickLocationCity(String(value));
      else if (field === 'returnDropoffLocation') next.returnDropoffCity = getQuickLocationCity(String(value));

      if (field === 'tripType') {
        Object.assign(next, normalizeAirportRouteDirection(next));
        // A selected airport determines the direction even if the customer
        // taps a different service tile afterward. With no airport selected,
        // keep the chosen airport direction so its airport selector can appear.
        if (isAirportLocation(next.pickupLocation) || isAirportLocation(next.dropoffLocation)) {
          next.tripType = syncTripTypeWithRoute(next.tripType, next.pickupLocation, next.dropoffLocation) as WhatsAppBookingFormData['tripType'];
        }
        if (next.tripType !== 'استقبال من المطار') {
          next.airline = '';
          next.flightNumber = '';
        }
      }

      if (field === 'hasReturnTrip' && value === true) {
        if (!next.returnPickupLocation.trim() && next.dropoffLocation.trim()) {
          next.returnPickupLocation = next.dropoffLocation.trim();
          next.returnPickupCity = next.dropoffCity || '';
          next.returnPickupLatitude = next.dropoffLatitude;
          next.returnPickupLongitude = next.dropoffLongitude;
        }
        if (!next.returnDropoffLocation.trim() && next.pickupLocation.trim()) {
          next.returnDropoffLocation = next.pickupLocation.trim();
          next.returnDropoffCity = next.pickupCity || '';
          next.returnDropoffLatitude = next.pickupLatitude;
          next.returnDropoffLongitude = next.pickupLongitude;
        }
      }

      if (field === 'passengersCount' || field === 'luggageCount') {
        const sanitized = sanitizeIntegerInput(String(value));
        next[field] = sanitized as WhatsAppBookingFormData[K];
        const pax = parseStrictInt(next.passengersCount);
        const bags = parseStrictInt(next.luggageCount);

        if (pax !== null && pax >= 1 && bags !== null && bags >= 0) {
          const outAlloc = allocateVehicleForTrip({
            passengersCount: pax,
            luggageCount: bags,
            preferredCategory: prev.serviceCategory,
          });
          // A category the numbers forced is handed back the moment they fit again;
          // a category the customer picked himself is never touched.
          next.serviceCategory = restoreCategory ?? outAlloc.effectiveCategory;
        }
      }

      if (field === 'serviceCategory') {
        const pax = parseStrictInt(next.passengersCount);
        const bags = parseStrictInt(next.luggageCount);
        if (pax !== null && pax >= 1 && bags !== null && bags >= 0) {
          const outAlloc = allocateVehicleForTrip({
            passengersCount: pax,
            luggageCount: bags,
            preferredCategory: value as ServiceCategoryKey,
          });
          next.serviceCategory = outAlloc.effectiveCategory;
        }
      }

      return next;
    });

    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      if (field === 'luggageCount' || field === 'passengersCount' || field === 'serviceCategory') {
        delete next.serviceCategory;
      }
      if (field === 'tripDate' || field === 'tripTime') {
        delete next.returnDate;
        delete next.returnTime;
      }
      return next;
    });

    if (preparedSubmission) {
      setPreparedSubmission(null);
    }
  };

  // Place picks write their coordinates under explicit keys, so a picked point
  // stays tied to its own leg instead of riding along on a generic field update.
  const applyPlaceCoordinates = (
    leg: 'pickup' | 'dropoff' | 'returnPickup' | 'returnDropoff',
    place: { latitude?: number; longitude?: number },
  ) => {
    resetSubmissionBookingId();
    setFormData((prev) => {
      if (leg === 'pickup') return { ...prev, pickupLatitude: place.latitude, pickupLongitude: place.longitude };
      if (leg === 'dropoff') return { ...prev, dropoffLatitude: place.latitude, dropoffLongitude: place.longitude };
      if (leg === 'returnPickup') return { ...prev, returnPickupLatitude: place.latitude, returnPickupLongitude: place.longitude };
      return { ...prev, returnDropoffLatitude: place.latitude, returnDropoffLongitude: place.longitude };
    });
  };
  const handleAirportEndpointSelection = (
    field: 'pickupLocation' | 'dropoffLocation' | 'returnPickupLocation' | 'returnDropoffLocation',
    cityField: 'pickupCity' | 'dropoffCity' | 'returnPickupCity' | 'returnDropoffCity',
    value: string
  ) => {
    if (handleEndpointChange(field, value)) {
      updateField(cityField, value ? getQuickLocationCity(value) : '');
    }
  };

  if (!isInline && !isOpen) return null;

  const coreOutboundReady = isCoreOutboundTripReady(formData);

  const handleStepPassengersDelta = (delta: number) => {
    const current = parseStrictInt(formData.passengersCount);
    if (current === null) {
      if (delta > 0) updateField('passengersCount', '1');
      return;
    }
    const nextVal = Math.max(1, current + delta);
    updateField('passengersCount', String(nextVal));
  };

  const handleStepLuggageDelta = (delta: number) => {
    const current = parseStrictInt(formData.luggageCount);
    if (current === null) {
      updateField('luggageCount', delta > 0 ? '1' : '0');
      return;
    }
    const nextVal = Math.max(0, current + delta);
    updateField('luggageCount', String(nextVal));
  };

  /**
   * Adding or removing fields must not move the page under the customer's
   * thumb. Nothing here focuses a field: the modal scroll stays on the element
   * he was looking at, measured before and after the change.
   */
  const keepScrollWhileChanging = (mutate: () => void) => {
    const beforeScroll = bookingScrollRef.current?.scrollTop ?? 0;
    const restore = () => {
      const scroller = bookingScrollRef.current;
      if (!scroller) return;
      // Exactly where he was standing: nothing above him moves, and the fields
      // that appear show up below his thumb instead of pulling the page.
      scroller.scrollTop = beforeScroll;
    };
    mutate();
    window.requestAnimationFrame(restore);
    window.requestAnimationFrame(() => window.requestAnimationFrame(restore));
  };

  const handleSwapRoute = () => {
    resetSubmissionBookingId();
    setFormData((prev) => ({
      ...prev,
      pickupLocation: prev.dropoffLocation,
      dropoffLocation: prev.pickupLocation,
      pickupCity: prev.dropoffCity || '',
      dropoffCity: prev.pickupCity || '',
      pickupLatitude: prev.dropoffLatitude,
      pickupLongitude: prev.dropoffLongitude,
      dropoffLatitude: prev.pickupLatitude,
      dropoffLongitude: prev.pickupLongitude,
      tripType: inferTripTypeFromRoute(prev.dropoffLocation, prev.pickupLocation),
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.pickupLocation;
      delete next.dropoffLocation;
      return next;
    });
    if (preparedSubmission) setPreparedSubmission(null);
  };

  const handleAutoFillReturnFromOutbound = () => {
    resetSubmissionBookingId();
    setFormData((prev) => ({
      ...prev,
      returnPickupLocation: prev.dropoffLocation,
      returnDropoffLocation: prev.pickupLocation,
      returnPickupCity: prev.dropoffCity || '',
      returnDropoffCity: prev.pickupCity || '',
      returnPickupLatitude: prev.dropoffLatitude,
      returnPickupLongitude: prev.dropoffLongitude,
      returnDropoffLatitude: prev.pickupLatitude,
      returnDropoffLongitude: prev.pickupLongitude,
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.returnPickupLocation;
      delete next.returnDropoffLocation;
      return next;
    });
    if (preparedSubmission) setPreparedSubmission(null);
  };

  // Required-field keyboard flow across all three booking stages.
  const getRequiredFieldSequence = () => [
    { key: 'pickupLocation' as const, id: 'bk-pickup' },
    { key: 'dropoffLocation' as const, id: 'bk-dropoff' },
    { key: 'tripDate' as const, id: 'bk-date' },
    { key: 'tripTime' as const, id: 'bk-time' },
    ...(formData.hasReturnTrip ? [
      { key: 'returnDate' as const, id: 'bk-return-date' },
      { key: 'returnTime' as const, id: 'bk-return-time' },
      { key: 'returnPickupLocation' as const, id: 'bk-return-pickup' },
      { key: 'returnDropoffLocation' as const, id: 'bk-return-dropoff' },
    ] : []),
    { key: 'passengersCount' as const, id: 'bk-passengers' },
    { key: 'luggageCount' as const, id: 'bk-luggage' },
    { key: 'fullName' as const, id: 'bk-fullname' },
    { key: 'phone' as const, id: 'bk-phone' },
  ];

  const focusField = (id: string) => {
    window.setTimeout(() => {
      const element = document.getElementById(id);
      element?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      element?.focus({ preventScroll: true });
    }, 60);
  };

  const focusFirstInvalidBookingField = (validationErrors: BookingValidationErrors) => {
    const firstInvalid = getRequiredFieldSequence().find(({ key }) => Boolean(validationErrors[key]));
    if (firstInvalid) focusField(firstInvalid.id);
  };

  /**
   * Never move the page or the keyboard. A field that needs the customer is
   * shown with one gold sweep around its card instead of a scroll or a focus.
   */
  /**
   * Bring a field to the customer: a smooth scroll that stops with the whole
   * field on screen, one gold sweep around its card, and focus only when the
   * flow itself is moving him forward.
   */
  const revealField = (id: string, options: { focus?: boolean } = {}) => {
    window.setTimeout(() => {
      const element = document.getElementById(id);
      if (!element) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
      const host = element.parentElement;
      if (host && !host.querySelector(':scope > .aw-field-spotlight')) {
        host.classList.add('aw-field-spotlight-host');
        const ring = document.createElement('span');
        ring.className = 'aw-field-spotlight';
        ring.setAttribute('aria-hidden', 'true');
        host.appendChild(ring);
        window.setTimeout(() => {
          ring.remove();
          host.classList.remove('aw-field-spotlight-host');
        }, 900);
      }
      if (options.focus) element.focus({ preventScroll: true });
    }, 160);
  };

  const spotlightField = (id: string) => revealField(id);

  /**
   * Guided focus: once a field holds a complete value (a place picked from the
   * list, a date chosen, a full time) the form moves to the next field and
   * rings it. Typing alone never moves the page.
   */
  const advanceFromField = (id: string) => {
    const sequence = getRequiredFieldSequence();
    const index = sequence.findIndex((entry) => entry.id === id);
    const next = index >= 0 ? sequence[index + 1] : null;
    if (!next) return;
    window.setTimeout(() => {
      const host = document.getElementById(next.id);
      const target = host && !(host instanceof HTMLInputElement || host instanceof HTMLSelectElement || host instanceof HTMLTextAreaElement)
        ? host.querySelector<HTMLElement>('input, select, textarea')
        : host;
      target?.focus({ preventScroll: true });
    }, 180);
    revealField(next.id, { focus: true });
  };

  /** The first field that still needs input once the return trip is gone. */
  const firstFieldNeedingInputAfterReturn = (): string | null => {
    const validation = validateWhatsAppBookingForm({ ...formData, hasReturnTrip: false });
    const first = getRequiredFieldSequence().find(({ key }) => Boolean(validation.errors[key]));
    return first?.id ?? null;
  };

  // Every field the customer walks past, in the order it appears on screen.
  // Optional ones (airline, flight number) are part of the walk: he decides to
  // skip them, the form does not decide for him.
  const FLOW_FIELD_IDS: Array<{ key: keyof WhatsAppBookingFormData; id: string }> = [
    { key: 'pickupLocation', id: 'bk-pickup' },
    { key: 'flightNumber', id: 'bk-flight' },
    { key: 'dropoffLocation', id: 'bk-dropoff' },
    { key: 'tripDate', id: 'bk-date' },
    { key: 'tripTime', id: 'bk-time-hour' },
    { key: 'passengersCount', id: 'bk-passengers' },
    { key: 'luggageCount', id: 'bk-luggage' },
    { key: 'returnDate', id: 'bk-return-date' },
    { key: 'returnTime', id: 'bk-return-time-hour' },
    { key: 'returnPickupLocation', id: 'bk-return-pickup' },
    { key: 'returnDropoffLocation', id: 'bk-return-dropoff' },
    { key: 'fullName', id: 'bk-fullname' },
    { key: 'phone', id: 'bk-phone' },
  ];

  // A wrong number is the customer's own problem to fix, and he should hear it
  // while he is still on the field rather than after pressing send.
  const validatePhoneOnBlur = () => {
    const raw = formData.phone.trim();
    if (raw && !isValidPhoneInput(raw)) {
      setErrors((previous) => ({ ...previous, phone: 'أدخل رقم هاتف صحيحًا: من 7 إلى 16 رقمًا.' }));
    } else if (raw) {
      setErrors((previous) => {
        if (!previous.phone) return previous;
        const next = { ...previous };
        delete next.phone;
        return next;
      });
    }
  };

  const handleRequiredFieldEnter = (
    event: React.KeyboardEvent<HTMLInputElement>,
    field: keyof WhatsAppBookingFormData
  ) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const visible = FLOW_FIELD_IDS.filter(({ id }) => {
      const element = document.getElementById(id);
      return Boolean(element && element.getClientRects().length > 0);
    });
    const currentIndex = visible.findIndex(({ key }) => key === field);
    const next = currentIndex >= 0 ? visible[currentIndex + 1] : undefined;
    if (next) focusField(next.id);
    else if (page === 1) focusField('bk-next-page');
    else if (page === 2) focusField('bk-next-customer');
    else focusField('bk-submit');
  };

  const persistBookingBeforeWhatsApp = async (bookingId: string, mode: BookingFlowMode) => {
    // The booking flow is the point where a visitor gains an identity, so the
    // notification provider subscribes to it now instead of at first paint.
    requestAccountSession();
    // Wait for Firebase to restore any persisted customer session before
    // deciding whether this booking needs a new anonymous identity.
    await auth.authStateReady();
    let customer = auth.currentUser;
    if (!customer) {
      const credential = await signInAnonymously(auth);
      customer = credential.user;
    }
    const customerId = customer.uid;
    const createdAt = new Date().toISOString();
    const customerEmail = customer.email || '';
    let bookingRecord: Record<string, unknown>;
    if (mode === 'transfer') {
      bookingRecord = buildTransferBookingRecord(formData, pricingSummary, customerId, customerEmail, createdAt);
    } else {
      const pkg = getDailyRentalPackage(dailyPackageId);
      bookingRecord = buildDailyRentalBookingRecord({
        customerId,
        customerName: dailyName,
        customerPhone: dailyPhone,
        customerEmail,
        pkg,
        usageDate: dailyUsageDate,
        startTime: dailyStartTime,
        notes: dailyNotes,
        createdAt,
      });
    }
    // Sending the form is the customer's consent. The notice under the submit
    // button says what the data is used for, and it never blocks the booking.
    bookingRecord.privacyConsentAccepted = true;
    bookingRecord.privacyConsentVersion = BOOKING_CONSENT_VERSION;

    const serverSubmission = await createServerAuthoritativeBooking({
      bookingId,
      mode,
      record: bookingRecord,
      ...(mode === 'daily_rental' ? { packageId: dailyPackageId } : {
        places: {
          pickup: formData.pickupLatitude !== undefined && formData.pickupLongitude !== undefined
            ? { latitude: formData.pickupLatitude, longitude: formData.pickupLongitude } : undefined,
          dropoff: formData.dropoffLatitude !== undefined && formData.dropoffLongitude !== undefined
            ? { latitude: formData.dropoffLatitude, longitude: formData.dropoffLongitude } : undefined,
          returnPickup: formData.returnPickupLatitude !== undefined && formData.returnPickupLongitude !== undefined
            ? { latitude: formData.returnPickupLatitude, longitude: formData.returnPickupLongitude } : undefined,
          returnDropoff: formData.returnDropoffLatitude !== undefined && formData.returnDropoffLongitude !== undefined
            ? { latitude: formData.returnDropoffLatitude, longitude: formData.returnDropoffLongitude } : undefined,
        },
      }),
    });
    const savedRecord = serverSubmission.record;

    // Ensure every customer who completes a booking has a directory profile,
    // including anonymous Auth sessions. This is best-effort so a profile
    // indexing failure can never roll back or block a successfully saved booking.
    const customerProfile = buildCustomerDirectoryProfile({
      displayName: mode === 'daily_rental' ? dailyName : formData.fullName,
      phone: mode === 'daily_rental' ? dailyPhone : formData.phone,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified === true,
      updatedAt: createdAt,
    });
    void Promise.all([
      setDoc(doc(db, 'customers', customerId), customerProfile, { merge: true }),
      setDoc(doc(db, 'customerDirectoryProfiles', customerId), customerProfile, { merge: true }),
    ])
      .catch((error) => {
        console.warn('Booking saved, but customer directory sync failed:', error);
      });

    const notificationId = `booking_received_${bookingId}`;
    const notificationBody = mode === 'daily_rental'
      ? `تم استلام طلب التأجير اليومي الخاص بك. رقم الطلب: ${bookingId.slice(0, 8)}. يمكنك متابعة حالته من حسابك.`
      : (() => {
          const categoryLabel = typeof savedRecord.serviceCategoryLabel === 'string' ? savedRecord.serviceCategoryLabel : null;
          const totalPrice = typeof savedRecord.estimatedPrice === 'number' ? savedRecord.estimatedPrice : null;
          const priceLabel = totalPrice !== null && Number.isFinite(totalPrice) && totalPrice > 0
            ? `${formatEgp(totalPrice)}`
            : 'عرض سعر بعد مراجعة تفاصيل المسار';
          const lines = [
            `السيد/ة ${formData.fullName}،`,
            '',
            'نشكر لكم اختيار الوكيل لخدمات الليموزين، ونقدّر ثقتكم بنا.',
            '',
            `نؤكد استلام طلب الحجز رقم ${bookingId.slice(0, 8)} بنجاح، وقد تم تسجيل تفاصيل رحلتكم لمراجعتها واستكمال إجراءات التأكيد.`,
            '',
            'تفاصيل طلبكم:',
            `▪️ تاريخ الرحلة: ${formatReadableDate(formData.tripDate)}`,
            `▪️ موعد التحرك: ${formatReadableTime(formData.tripTime)}`,
            `▪️ نقطة الانطلاق: ${formData.pickupLocation}`,
            `▪️ الوجهة: ${formData.dropoffLocation}`,
            ...(categoryLabel ? [`▪️ فئة الخدمة: ${categoryLabel}`] : []),
            `▪️ القيمة التقديرية: ${priceLabel}`,
          ];
          if (formData.hasReturnTrip) {
            lines.push(
              '',
              'تفاصيل رحلة العودة:',
              `▪️ التاريخ: ${formatReadableDate(formData.returnDate)}`,
              `▪️ موعد التحرك: ${formatReadableTime(formData.returnTime)}`,
              `▪️ نقطة الانطلاق: ${formData.returnPickupLocation}`,
              `▪️ الوجهة: ${formData.returnDropoffLocation}`,
              `▪️ القيمة: ${typeof savedRecord.returnPrice === 'number' && savedRecord.returnPrice > 0
                ? `${formatEgp(savedRecord.returnPrice)}`
                : 'ضمن عرض السعر بعد مراجعة المسار'}`,
            );
          }
          lines.push(
            '',
            'سيقوم فريقنا بمراجعة تفاصيل الطلب والتواصل معكم لاستكمال تأكيد الحجز.',
            '',
            'نقدّر ثقتكم، ونتطلع إلى تقديم تجربة تنقل راقية، باهتمام مهني يليق بكم وبوجهتكم.',
            '',
            'AL WAKEEL™ LIMOUSINE',
            'رحلة تليق بوجهتك.',
          );
          return lines.join('\n');
        })();
    try {
      const inboxRef = doc(db, 'customers', customerId, 'inbox', notificationId);
      await setDoc(inboxRef, {
        title: 'تم استلام طلب الحجز', body: notificationBody, category: 'booking',
        type: 'booking_received', bookingId, createdAt, senderUid: customerId,
        isRead: false, openedAt: null, readAt: null, targetScope: 'booking_event',
        targetRoute: 'my-bookings', dedupeKey: 'booking-received:' + bookingId,
      });
    } catch (error) { console.warn('Booking saved, but inbox notification failed:', error); }
    // The device push for a new booking is queued by the booking Worker only.
    try { onBookingSubmitted?.(); } catch (error) { console.warn('Post-booking callback failed:', error); }
    try { window.sessionStorage.removeItem(DRAFT_STORAGE_KEY); } catch { /* ignore */ }
    return savedRecord;
  };

  const scrollBookingToTop = () => {
    window.setTimeout(() => bookingScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  };

  // Step 1: route and schedule only.
  const handleNextPage = () => {
    const tripErrors = validateSectionB(formData);
    if (Object.keys(tripErrors).length) {
      setErrors((prev) => ({ ...prev, ...tripErrors }));
      focusFirstInvalidBookingField(tripErrors);
      return;
    }
    setPage(2);
    scrollBookingToTop();
  };

  // Step 2: capacity, eligible service categories and the live quote.
  const handleNextCapacityPage = () => {
    const capacityErrors = validateSectionC(formData);
    if (Object.keys(capacityErrors).length) {
      setErrors((prev) => ({ ...prev, ...capacityErrors }));
      focusFirstInvalidBookingField(capacityErrors);
      return;
    }
    setPage(3);
    scrollBookingToTop();
    // Move the passenger-details view directly to the name field on every presentation mode.
    focusField('bk-fullname');
  };

  const handlePreviousPage = (target: 1 | 2) => {
    setPage(target);
    scrollBookingToTop();
  };

  /**
   * The queue in `pendingBookings` keeps a submission the worker did not take.
   * This only reflects it to the customer: it never sends anything itself.
   */
  const reflectPendingBooking = async (bookingId: string): Promise<boolean> => {
    const { listPendingBookings } = await import('../lib/pendingBookings');
    const entry = (await listPendingBookings()).find((item) => item.bookingId === bookingId);
    if (!entry) return false;
    setPendingBooking({ bookingId, abandoned: entry.abandoned });
    return true;
  };

  const dismissPendingBooking = async () => {
    if (!pendingBooking) return;
    const { removePendingBooking } = await import('../lib/pendingBookings');
    await removePendingBooking(pendingBooking.bookingId);
    setPendingBooking(null);
  };

  // While the notice is up, follow the queue: it disappears when the worker
  // records the booking, and its wording changes if the queue gives up.
  useEffect(() => {
    if (!pendingBooking) return;
    let active = true;
    const check = async () => {
      const { listPendingBookings } = await import('../lib/pendingBookings');
      const entry = (await listPendingBookings()).find((item) => item.bookingId === pendingBooking.bookingId);
      if (!active) return;
      if (!entry) setPendingBooking(null);
      else if (entry.abandoned !== pendingBooking.abandoned) {
        setPendingBooking({ bookingId: pendingBooking.bookingId, abandoned: entry.abandoned });
      }
    };
    const timer = window.setInterval(() => { void check(); }, 5000);
    window.addEventListener('online', check);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('online', check);
    };
  }, [pendingBooking]);

  const handleSubmitTripBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionError(null);
    if (isSubmitting || submissionLockRef.current) return;
    const validation = validateWhatsAppBookingForm(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      // A trip or capacity problem sends the customer back to page one.
      const routeKeys: Array<keyof WhatsAppBookingFormData> = [
        'pickupLocation', 'dropoffLocation', 'tripDate', 'tripTime',
        'returnDate', 'returnTime', 'returnPickupLocation', 'returnDropoffLocation',
      ];
      const capacityKeys: Array<keyof WhatsAppBookingFormData> = ['passengersCount', 'luggageCount', 'serviceCategory'];
      if (routeKeys.some((key) => Boolean(validation.errors[key]))) setPage(1);
      else if (capacityKeys.some((key) => Boolean(validation.errors[key]))) setPage(2);
      window.setTimeout(() => focusFirstInvalidBookingField(validation.errors), 80);
      return;
    }
    submissionLockRef.current = true;
    setIsSubmitting(true);
    const bookingId = getStableSubmissionBookingId();
    // Save first; WhatsApp opens only after the customer taps the handoff link.
    try {
      const savedRecord = await persistBookingBeforeWhatsApp(bookingId, 'transfer');
      const authoritativeSummary = {
        ...pricingSummary,
        outboundPriceEgp: typeof savedRecord.outboundPrice === 'number' ? savedRecord.outboundPrice : null,
        returnPriceEgp: typeof savedRecord.returnPrice === 'number' ? savedRecord.returnPrice : null,
        totalPriceEgp: typeof savedRecord.estimatedPrice === 'number' ? savedRecord.estimatedPrice : null,
        requiresPriceReview: savedRecord.requiresPriceReview === true,
        outboundAllocation: pricingSummary.outboundAllocation && typeof savedRecord.serviceCategory === 'string'
          ? { ...pricingSummary.outboundAllocation, effectiveCategory: savedRecord.serviceCategory as ServiceCategoryKey }
          : pricingSummary.outboundAllocation,
        returnAllocation: pricingSummary.returnAllocation && typeof savedRecord.returnServiceCategory === 'string'
          ? { ...pricingSummary.returnAllocation, effectiveCategory: savedRecord.returnServiceCategory as ServiceCategoryKey }
          : pricingSummary.returnAllocation,
      };
      const message = buildStructuredWhatsAppBookingMessage(formData, authoritativeSummary, bookingId);
      const waUrl = buildWhatsAppClickToChatUrl(message);
      const waWebUrl = buildWhatsAppWebFallbackUrl(message);
      // The order is recorded. The customer stays on the confirmation card, which
      // carries the order number, and opens WhatsApp from its button: navigating
      // straight to WhatsApp used to hide that card before anyone saw it.
      setPreparedSubmission({ mode: 'transfer', bookingId, waUrl, waWebUrl, openedProgrammatically: false, persistenceWarning: null, confirmed: true });
    } catch (error) {
      console.error('Booking could not be saved; WhatsApp was not opened:', error);
      const savedForRetry = await reflectPendingBooking(bookingId);
      const userMessage = savedForRetry
        ? 'تعذر الاتصال بخدمة التسجيل الآن. تفاصيل طلبك محفوظة على هذا الجهاز وسيُعاد إرسالها تلقائيًا.'
        : error instanceof Error && /[\u0600-\u06FF]/.test(error.message)
          ? error.message
          : 'تعذر تسجيل طلبك الآن بسبب مشكلة في الاتصال. لم يتم فتح واتساب حتى لا تفقد طلبك. حاول مرة أخرى.';
      setSubmissionError(userMessage);
      setPage(3);
    } finally { releaseSubmissionLock(); }
  };

  const validateDailyRentalFields = (): Record<string, string> => {
    const today = getLocalDateInputValue();
    const nextErr: Record<string, string> = {};
    if (!dailyUsageDate.trim()) nextErr.dailyUsageDate = 'حدد تاريخ الاستخدام.';
    else if (dailyUsageDate.trim() < today) nextErr.dailyUsageDate = 'تاريخ الاستخدام لا يمكن أن يكون في الماضي.';
    if (!dailyStartTime.trim()) nextErr.dailyStartTime = 'حدد وقت البدء.';
    if (!dailyName.trim()) nextErr.dailyName = 'أدخل الاسم بالكامل.';
    else if (dailyName.trim().length > 120) nextErr.dailyName = 'الاسم يجب ألا يتجاوز 120 حرفًا.';
    if (!isValidPhoneInput(dailyPhone)) nextErr.dailyPhone = 'أدخل رقم هاتف صحيحًا.';
    return nextErr;
  };

  /** Step one of the daily rental checks its fields before step two opens. */
  const handleDailyNextPage = () => {
    const nextErr = validateDailyRentalFields();
    if (Object.keys(nextErr).length) {
      setDailyErrors(nextErr);
      const order = ['dailyUsageDate', 'dailyStartTime', 'dailyName', 'dailyPhone'];
      const firstKey = order.find((key) => nextErr[key]);
      const fieldId: Record<string, string> = {
        dailyUsageDate: 'daily-date-day',
        dailyStartTime: 'daily-time-hour',
        dailyName: 'daily-name',
        dailyPhone: 'daily-phone',
      };
      const target = firstKey ? document.getElementById(fieldId[firstKey]) : null;
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
      return;
    }
    setDailyErrors({});
    setDailyPage(2);
    window.setTimeout(() => {
      bookingScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }, 0);
  };

  const handleSubmitDailyRental = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionError(null);
    if (isSubmitting || submissionLockRef.current) return;
    const nextErr = validateDailyRentalFields();
    if (Object.keys(nextErr).length) { setDailyErrors(nextErr); return; }
    setDailyErrors({});
    submissionLockRef.current = true;
    setIsSubmitting(true);
    const bookingId = getStableSubmissionBookingId();
    try {
      const savedRecord = await persistBookingBeforeWhatsApp(bookingId, 'daily_rental');
      const authoritativePackage = {
        ...getDailyRentalPackage(dailyPackageId),
        priceEgp: typeof savedRecord.estimatedPrice === 'number' ? savedRecord.estimatedPrice : 0,
      };
      const message = buildDailyRentalWhatsAppMessage({
        customerName: dailyName.trim(), customerPhone: dailyPhone.trim(),
        pkg: authoritativePackage, usageDate: dailyUsageDate,
        startTime: dailyStartTime, notes: dailyNotes,
      });
      const waUrl = buildDailyRentalWhatsAppUrl({
        customerName: dailyName.trim(), customerPhone: dailyPhone.trim(),
        pkg: authoritativePackage, usageDate: dailyUsageDate,
        startTime: dailyStartTime, notes: dailyNotes,
      });
      const waWebUrl = buildWhatsAppWebFallbackUrl(message);
      // Same as a trip booking: the customer sees the order number first and
      // sends the WhatsApp message by tapping the button.
      setPreparedSubmission({ mode: 'daily_rental', bookingId, waUrl, waWebUrl, openedProgrammatically: false, persistenceWarning: null, confirmed: true });
    } catch (error) {
      console.error('Daily rental booking could not be saved; WhatsApp was not opened:', error);
      if (await reflectPendingBooking(bookingId)) {
        // Nothing else to change: the same notice sits above the submit button.
      } else {
        const userMessage = error instanceof Error && /[\u0600-\u06FF]/.test(error.message)
          ? error.message
          : 'تعذر تسجيل طلبك الآن بسبب مشكلة في الاتصال. لم يتم فتح واتساب حتى لا تفقد طلبك. حاول مرة أخرى.';
        setSubmissionError(userMessage);
      }
    } finally { releaseSubmissionLock(); }
  };

  const effectiveCategory =
    pricingSummary.countsConfirmed && pricingSummary.outboundCapacity
      ? pricingSummary.outboundCapacity.effectiveCategory
      : null;
  const effectiveCategoryMeta = effectiveCategory ? SERVICE_CATEGORIES[effectiveCategory] : null;
  const allowedCategories =
    pricingSummary.countsConfirmed && pricingSummary.outboundCapacity
      ? pricingSummary.outboundCapacity.allowedCategories
      : [];

  // A place the fare catalogue does not know is quoted after review, not refused.
  // The note says why the number is missing and offers the nearest listed place.
  const pickupRouteNotice = routeLocationNotice(formData.pickupLocation, formData.pickupCity);
  const dropoffRouteNotice = routeLocationNotice(formData.dropoffLocation, formData.dropoffCity);

  const renderRouteNotice = (
    field: 'pickupLocation' | 'dropoffLocation',
    notice: RouteLocationNotice | null,
    cityField: 'pickupCity' | 'dropoffCity'
  ) => {
    if (!notice) return null;
    return (
      <div
        role="status"
        className="mt-2 rounded-xl border border-amber-400/70 bg-[#101010] px-3 py-2 text-xs leading-relaxed text-[#DFC89B]"
      >
        <p>{notice.message}</p>
        {notice.suggestions.length > 0 && (
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[#9A9A96]">هل تقصد:</span>
            {notice.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  if (handleEndpointChange(field, suggestion)) {
                    updateField(cityField, getQuickLocationCity(suggestion));
                  }
                }}
                className="min-h-8 rounded-lg border border-[#C9A96B]/40 bg-[#101010] px-2.5 py-1 text-xs text-[#DFC89B] transition-colors hover:border-[#C9A96B]/70 hover:text-white"
              >
                {suggestion}
              </button>
            ))}
          </p>
        )}
      </div>
    );
  };

  return (
    <div
      className={
        dialogMode
          ? 'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-[#171717]/85 backdrop-blur-md overflow-y-auto'
          : 'relative w-full aw-booking-inline'
      }
      id="booking-form-root"
      ref={dialogRef}
      role={dialogMode ? 'dialog' : 'region'}
      aria-modal={dialogMode ? true : undefined}
      aria-labelledby="booking-modal-title"
      tabIndex={-1}
      dir="rtl"
    >
      <div
        className={
          dialogMode
            ? 'aw-booking-conversion-v2 aw-booking-metal-shell aw-premium-booking-shell relative w-full max-w-4xl h-[94dvh] max-h-[94dvh] flex flex-col bg-[#242424] border-t sm:border border-[#C9A96B]/30 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden sm:my-3 text-right text-[#F6F5F1]'
            : 'aw-booking-conversion-v2 aw-booking-metal-shell aw-booking-inline-shell relative w-full flex flex-col bg-[#242424] border border-[#C9A96B]/30 rounded-3xl shadow-2xl overflow-hidden text-right text-[#F6F5F1]'
        }
      >

        {/* Header */}
        <div className="aw-premium-booking-header flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5 bg-[#101010] border-b border-[#C9A96B]/20 gap-3">
          <div className="min-w-0 flex items-center gap-3 sm:gap-4">
            <div className="aw-booking-brand-mark flex shrink-0 items-center justify-center" aria-hidden="true">
              <img src="/brand-mark.svg?v=20261201" alt="" width="38" height="38" />
            </div>
            <div className="min-w-0">
              <p className="aw-booking-eyebrow mb-1" dir="ltr">AL WAKEEL™ · PRIVATE MOBILITY</p>
              <h2 id="booking-modal-title" className="font-card-heading text-white truncate">
                {bookingMode === 'daily_rental'
                  ? 'حجز التأجير اليومي داخل الإسكندرية'
                  : 'احجز رحلتك الخاصة'}
              </h2>
              <p className="font-label text-[#DFC89B] mt-1">
                تجربة حجز واضحة · تفاصيل دقيقة
              </p>
              {bookingMode === 'daily_rental' ? (
                <p className="mt-1.5 inline-flex items-center rounded-full border border-[#C9A96B]/40 px-2.5 py-0.5 text-xs font-label text-[#DFC89B]">خطوة {dailyPage === 2 ? '2' : '1'} من 2</p>
              ) : (
                <div className="mt-2 max-w-[260px]" aria-label={`الخطوة ${page} من 3`}>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#DFC89B]">
                    <span>الخطوة {page} من 3</span>
                    <span>{page === 1 ? 'تفاصيل الرحلة' : page === 2 ? 'السيارة والسعر' : 'بياناتك والتأكيد'}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#3A342A]" role="progressbar" aria-label="تقدم خطوات الحجز" aria-valuetext={`الخطوة ${page} من 3`} aria-valuemin={1} aria-valuemax={3} aria-valuenow={page}>
                    <div className="h-full rounded-full bg-[#C9A96B] transition-[width] duration-300" style={{ width: `${(page / 3) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            hidden={!dialogMode}
            onClick={onClose}
            aria-label="إغلاق نافذة الحجز"
            className="text-[#9A9A96] hover:text-white bg-[#242424] w-11 h-11 rounded-xl flex items-center justify-center transition-colors shrink-0 border border-[#C9A96B]/20"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className={
            dialogMode
              ? 'aw-premium-booking-scroll flex-1 min-h-0 p-4 sm:p-8 space-y-6 overflow-y-auto overscroll-contain scroll-pt-4'
              : 'aw-premium-booking-scroll p-4 sm:p-8 space-y-6'
          }
          ref={bookingScrollRef}
        >

          {/* Who the customer is dealing with, before anything is asked of him. */}
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-relaxed text-[#9A9A96]">
            <span className="text-[#DFC89B] font-semibold">{COMPANY_SHORT_NAME_AR}</span>
            <span aria-hidden="true">·</span>
            <span>{COMPANY_ADDRESS_AR}</span>
            <span aria-hidden="true">·</span>
            <a href={OFFICIAL_TEL_HREF} className="inline-flex items-center gap-1 text-[#DFC89B] hover:text-white">
              <PhoneIcon className="h-3 w-3" aria-hidden="true" />
              <span dir="ltr" className="font-latin tabular-nums">{OFFICIAL_WHATSAPP_NUMBER}</span>
            </a>
          </p>

          {/* Mode Switcher: Trip Booking vs Daily Rental */}
          <div
            className="aw-booking-mode-switcher grid grid-cols-2 gap-2 p-1.5 bg-[#101010] border border-[#C9A96B]/25 rounded-2xl"
            role="group"
            aria-label="نوع الطلب"
          >
            <button
              type="button"
              aria-pressed={bookingMode === 'transfer'}
              onClick={() => {
                setBookingMode('transfer');
                setPreparedSubmission(null);
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors text-center leading-snug ${
                bookingMode === 'transfer'
                  ? 'bg-[#C9A96B] text-[#101010] font-bold'
                  : 'text-[#9A9A96] hover:text-white'
              }`}
            >
              حجز رحلة / مطار
            </button>
            <button
              type="button"
              aria-pressed={bookingMode === 'daily_rental'}
              aria-label="التأجير اليومي بالإسكندرية"
              onClick={() => {
                setBookingMode('daily_rental');
                setPreparedSubmission(null);
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors text-center leading-snug ${
                bookingMode === 'daily_rental'
                  ? 'bg-[#C9A96B] text-[#101010] font-bold'
                  : 'text-[#9A9A96] hover:text-white'
              }`}
            >
              تأجير يومي
            </button>
          </div>

          {/* Prepared / Open-Failure Submission Banner (zero WhatsApp branding, never clears data) */}
          {preparedSubmission && (
            <div
              ref={confirmationRef}
              role="status"
              aria-live="polite"
              className={`bg-[#101010] border rounded-2xl p-4 sm:p-5 space-y-4 ${
                preparedSubmission.confirmed && !preparedSubmission.persistenceWarning
                  ? 'border-[#C9A96B]/60'
                  : 'border-amber-400/70'
              }`}
            >
              <div className="flex items-start gap-3">
                {preparedSubmission.confirmed && !preparedSubmission.persistenceWarning ? (
                  <CheckCircle2 className="w-5 h-5 text-[#C9A96B] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <h3 className="font-subheading text-[#DFC89B]">
                    {preparedSubmission.confirmed
                      ? 'تم تسجيل طلبك بنجاح'
                      : preparedSubmission.persistenceWarning
                        ? 'تعذر تسجيل الطلب داخل النظام'
                        : preparedSubmission.openedProgrammatically
                          ? 'تم تسجيل الطلب؛ يمكنك استكمال التواصل عبر واتساب'
                          : 'تعذر فتح رابط الإرسال'}
                  </h3>
                  <p className="font-body text-[#F6F5F1] leading-relaxed">
                    {preparedSubmission.confirmed
                      ? 'تم تسجيل طلبكم مبدئيًا لدى فريق التشغيل. يرجى استكمال إرسال تفاصيل الطلب عبر واتساب، وسيقوم فريقنا بمراجعتها والتواصل معكم لاستكمال تأكيد الحجز.'
                      : preparedSubmission.persistenceWarning || (preparedSubmission.openedProgrammatically
                        ? BOOKING_PREPARED_INSTRUCTION_AR
                        : BOOKING_OPEN_FAILED_INSTRUCTION_AR)}
                  </p>
                </div>
              </div>

              {preparedSubmission.confirmed && (
                <div className="rounded-xl border border-[#C9A96B]/35 bg-[#171717] px-4 py-3 text-center">
                  <p className="text-xs text-[#9A9A96]">رقم الطلب</p>
                  <p dir="ltr" className="font-latin text-xl font-bold tracking-wider text-[#DFC89B]">
                    #{preparedSubmission.bookingId.slice(0, 8)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#9A9A96]">
                    احتفظ بالرقم لمتابعة الطلب مع فريق الحجز.
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                <a
                  href={preparedSubmission.waUrl}
                  target="_self"
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>افتح واتساب وابعت التفاصيل</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                <a
                  href={preparedSubmission.waWebUrl}
                  target="_self"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#242424] hover:bg-[#303030] border border-[#C9A96B]/35 text-[#F6F5F1] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>رابط الإرسال البديل</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#C9A96B]" />
                </a>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-4 py-2 rounded-xl border border-[#C9A96B]/20 text-xs sm:text-sm text-[#DFC89B] hover:text-white transition-colors whitespace-nowrap"
                >
                  إغلاق
                </button>
              </div>
            </div>
          )}

          {bookingMode === 'daily_rental' ? (
            /* ========================================================= */
            /* DAILY RENTAL — ALEXANDRIA FLOW (PRESERVED)                */
            /* ========================================================= */
            <form onSubmit={handleSubmitDailyRental} noValidate className="aw-booking-metal-form aw-booking-form aw-booking-daily-form space-y-6">
              {dailyPage === 1 && (
                <>
              <div>
                <h3 className="font-subheading text-white">اختر باقة التأجير اليومي داخل الإسكندرية *</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {DAILY_RENTAL_PACKAGES.map((pkg) => {
                  const isSelected = dailyPackageId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => { resetSubmissionBookingId(); setDailyPackageId(pkg.id); }}
                      className={`text-right rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#101010] border-[#C9A96B] ring-1 ring-[#C9A96B]/60'
                          : 'bg-[#101010]/70 border-[#C9A96B]/20 hover:border-[#C9A96B]/55'
                      }`}
                    >
                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span dir="ltr" className="font-latin text-xs font-semibold text-[#C9A96B]">
                            {pkg.titleEn}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                              isSelected
                                ? 'bg-[#C9A96B] border-[#C9A96B] text-[#101010]'
                                : 'border-[#C9A96B]/35 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <h4 className="font-card-heading text-white">{pkg.titleAr}</h4>
                        <p className="font-sub text-[#9A9A96]">
                          {pkg.durationLabelAr} · {pkg.distanceLabelAr} · {pkg.scopeLabelAr}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#C9A96B]/15 w-full flex items-center justify-between">
                        <span className="font-label text-[#DFC89B]">السعر:</span>
                        <span className="text-base sm:text-lg font-bold text-[#C9A96B] tabular-nums">
                          {formatEgp(pkg.priceEgp)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <ArabicDateField
                    id="daily-date"
                    label="تاريخ الاستخدام *"
                    hintId="daily-date-spoken"
                    emptyHint="اختر تاريخ الاستخدام من التقويم"
                    value={dailyUsageDate}
                    invalid={Boolean(dailyErrors.dailyUsageDate)}
                    min={getLocalDateInputValue()}
                    onChange={(next) => {
                      resetSubmissionBookingId();
                      setDailyUsageDate(next);
                      setDailyErrors((p) => ({ ...p, dailyUsageDate: '' }));
                    }}
                  />
                  {dailyErrors.dailyUsageDate && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {dailyErrors.dailyUsageDate}
                    </p>
                  )}
                </div>

                <div>
                  <ArabicTimeField
                    id="daily-time"
                    label="وقت البدء *"
                    hintId="daily-time-spoken"
                    emptyHint="اختر وقت البدء"
                    value={dailyStartTime}
                    invalid={Boolean(dailyErrors.dailyStartTime)}
                    onChange={(next) => {
                      resetSubmissionBookingId();
                      setDailyStartTime(next);
                      setDailyErrors((p) => ({ ...p, dailyStartTime: '' }));
                    }}
                  />
                  {dailyErrors.dailyStartTime && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {dailyErrors.dailyStartTime}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="daily-name" className="block font-label text-[#DFC89B] mb-1.5">
                    الاسم بالكامل *
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9A9A96] pointer-events-none" />
                    <input
                      id="daily-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="الاسم الكامل"
                      value={dailyName}
                      onChange={(e) => {
                        resetSubmissionBookingId();
                        setDailyName(e.target.value);
                        setDailyErrors((p) => ({ ...p, dailyName: '' }));
                      }}
                      className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:border-[#C9A96B] focus:outline-none"
                    />
                  </div>
                  {dailyErrors.dailyName && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {dailyErrors.dailyName}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="daily-phone" className="block font-label text-[#DFC89B] mb-1.5">
                    رقم الهاتف *
                  </label>
                  <div className="relative">
                    <PhoneIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-[#9A9A96] pointer-events-none" />
                    <input
                      id="daily-phone"
                      name="tel"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      dir="ltr"
                      placeholder="+20 10..."
                      value={dailyPhone}
                      onChange={(e) => {
                        resetSubmissionBookingId();
                        setDailyPhone(e.target.value);
                        setDailyErrors((p) => ({ ...p, dailyPhone: '' }));
                      }}
                      className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:border-[#C9A96B] focus:outline-none text-left"
                    />
                  </div>
                  {dailyErrors.dailyPhone && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {dailyErrors.dailyPhone}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="daily-notes" className="block font-label text-[#DFC89B] mb-1.5">
                  عنوان الاستلام داخل الإسكندرية (اختياري)
                </label>
                <input
                  id="daily-notes"
                  type="text"
                  placeholder="مثال: سموحة / سان ستيفانو..."
                  value={dailyNotes}
                  onChange={(e) => { resetSubmissionBookingId(); setDailyNotes(e.target.value); }}
                  className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B] focus:outline-none"
                />
              </div>

              {pendingBooking && (
                <PendingBookingNoticeCard
                  entry={pendingBooking}
                  onDismiss={() => void dismissPendingBooking()}
                />
              )}

              <div className={`${dialogMode ? 'sticky bottom-0 z-20' : 'relative z-10'} -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 border-t border-[#C9A96B]/20 bg-[#171717]/95 backdrop-blur-md`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs text-[#9A9A96]">{getDailyRentalPackage(dailyPackageId).titleAr}</p>
                    <p className="text-sm font-bold text-[#C9A96B] tabular-nums">
                      {formatEgp(getDailyRentalPackage(dailyPackageId).priceEgp)}
                    </p>
                  </div>
                  <button
                    id="daily-next-page"
                    type="button"
                    onClick={handleDailyNextPage}
                    className="shrink-0 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>متابعة</span>
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
                </>
              )}

              {dailyPage === 2 && (
                <>
              <button
                type="button"
                onClick={() => setDailyPage(1)}
                className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                <span>رجوع لتفاصيل الحجز</span>
              </button>
              {/* The same review the trip flow gives, so the daily rental is not a blind send. */}
              <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#101010] p-4 space-y-2 text-sm">
                <h4 className="font-subheading text-white">ملخص طلب التأجير اليومي</h4>
                {(() => {
                  const pkg = getDailyRentalPackage(dailyPackageId);
                  const rows: Array<[string, string]> = [
                    ['الباقة', `${pkg.titleAr} · ${pkg.durationLabelAr}`],
                    ['التاريخ', dailyUsageDate ? formatArabicLongDate(dailyUsageDate) : '—'],
                    ['وقت البدء', dailyStartTime ? formatReadableTime(dailyStartTime) : '—'],
                    ['الاسم', dailyName.trim() || '—'],
                    ['الهاتف', dailyPhone.trim() || '—'],
                  ];
                  return rows.map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3">
                      <span className="text-[#9A9A96]">{label}</span>
                      <span className="text-left text-white">{value}</span>
                    </div>
                  ));
                })()}
                <div className="flex items-center justify-between gap-2 border-t border-[#C9A96B]/25 pt-2">
                  <span className="font-subheading text-white">السعر</span>
                  <span className="text-base font-bold text-[#C9A96B] tabular-nums">
                    {formatEgp(getDailyRentalPackage(dailyPackageId).priceEgp)}
                  </span>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#C9A96B]/20">
                <a
                  href={OFFICIAL_TEL_HREF}
                  className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1.5"
                >
                  <PhoneIcon className="h-4 w-4 text-[#C9A96B]" />
                  <span>اتصال مباشر:</span>
                  <span dir="ltr" className="font-latin tabular-nums">{OFFICIAL_WHATSAPP_NUMBER}</span>
                </a>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm sm:text-base shadow-lg inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>أرسل طلب الحجز</span>
                </button>
              </div>
              <ReassuranceLines />
              <p className="text-xs leading-relaxed text-[#DFC89B]">
                ده طلب مبدئي، هنراجع التفاصيل ونأكدلك الرحلة على واتساب على نفس الرقم.
              </p>
              <p className="text-xs leading-relaxed text-[#9A9A96]">
                بضغط «أرسل طلب الحجز» نستخدم بياناتك لتنفيذ هذه الرحلة والتواصل معك بشأنها فقط، وفقًا لـ
                <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#DFC89B]">سياسة الخصوصية</a>.
              </p>
                </>
              )}
            </form>
          ) : (
            /* ========================================================= */
            /* 3-STAGE CONVERSION-OPTIMIZED TRIP BOOKING FLOW            */
            /* ========================================================= */
            <form onSubmit={handleSubmitTripBooking} noValidate className="aw-booking-metal-form aw-booking-form aw-booking-transfer-form space-y-7">

              <nav className="aw-booking-stepper" aria-label="مراحل الحجز">
                {[
                  { number: 1, label: 'الرحلة' },
                  { number: 2, label: 'السيارة والسعر' },
                  { number: 3, label: 'بياناتك' },
                ].map((step) => (
                  <div
                    key={step.number}
                    className="aw-booking-stepper-item"
                    data-state={page === step.number ? 'current' : page > step.number ? 'complete' : 'upcoming'}
                    aria-current={page === step.number ? 'step' : undefined}
                  >
                    <span className="aw-booking-stepper-number">
                      {page > step.number ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.number}
                    </span>
                    <span className="aw-booking-stepper-label">{step.label}</span>
                  </div>
                ))}
              </nav>

              {(formData.pickupLocation.trim() || formData.dropoffLocation.trim() || formData.tripDate) && (
                <section className="aw-booking-journey-strip" aria-label="ملخص مسار الرحلة">
                  <div className="aw-journey-route">
                    <div className="aw-journey-markers" aria-hidden="true">
                      <span className="aw-journey-origin-dot" />
                      <span className="aw-journey-connector" />
                      <span className="aw-journey-destination-dot" />
                    </div>
                    <div className="aw-journey-stops">
                      <div className="aw-journey-stop">
                        <span>نقطة التحرك</span>
                        <strong>{formData.pickupLocation || 'لم تُحدد بعد'}</strong>
                      </div>
                      <div className="aw-journey-stop">
                        <span>الوجهة</span>
                        <strong>{formData.dropoffLocation || 'لم تُحدد بعد'}</strong>
                      </div>
                    </div>
                  </div>
                  {(formData.pickupCity || formData.dropoffCity) && (
                    <p className="mt-2 text-xs text-[#E6D4AE]" role="status">
                      {formData.pickupCity && formData.dropoffCity
                        ? (formData.pickupCity === formData.dropoffCity
                          ? `رحلة داخل مدينة ${formData.pickupCity}`
                          : `المسار بين ${formData.pickupCity} و${formData.dropoffCity}`)
                        : `المدينة المحددة: ${formData.pickupCity || formData.dropoffCity}`}
                    </p>
                  )}
                  {(formData.tripDate || formData.tripTime) && (
                    <div className="aw-journey-schedule">
                      <TripDateIcon className="h-5 w-5" aria-hidden="true" />
                      <span>{formData.tripDate ? formatArabicLongDate(formData.tripDate) : 'التاريخ غير محدد'}</span>
                      {formData.tripTime && <><span className="aw-journey-schedule-divider" /><TripTimeIcon className="h-5 w-5" aria-hidden="true" /><span>{formatReadableTime(formData.tripTime)}</span></>}
                    </div>
                  )}
                </section>
              )}

              {/* ===================================================== */}
              {/* STAGE 1 — TRIP DETAILS (+ SMART RETURN QUESTION)      */}
              {/* ===================================================== */}
              {page === 1 && (
                <div className="aw-booking-stage aw-booking-stage-route space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0"><h3 className="font-subheading text-white">تفاصيل الرحلة</h3><p className="aw-booking-stage-intro">ابدأ بمسار الرحلة وموعدها؛ وسنرتّب لك بقية التفاصيل خطوة بخطوة.</p></div>
                    <button
                      type="button"
                      onClick={handleSwapRoute}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#101010] border border-[#C9A96B]/30 text-xs font-medium text-[#C9A96B] hover:border-[#C9A96B] whitespace-nowrap"
                    >
                      <RoundTripIcon className="h-4 w-4" />
                      <span>عكس الاتجاه</span>
                    </button>
                  </div>

                  {/* 4 Service Types */}
                  <div>
                    <label className="block font-label text-[#DFC89B] mb-2">
                      نوع الخدمة *
                    </label>
                    {formNotice?.tripType && (
                      <div className="mb-2">
                        <BookingNotice
                          tone={formNotice.gold ? 'gold' : 'amber'}
                          onClose={() => setFormNotice(null)}
                          closeLabel="إغلاق التنبيه"
                          action={
                            formNotice.tripType ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = formNotice.tripType;
                                  setFormNotice(null);
                                  if (next) setFormData((prev) => ({ ...prev, tripType: next }));
                                }}
                                className="shrink-0 inline-flex items-center min-h-[36px] px-3 rounded-lg bg-[#C9A96B] text-[#101010] text-xs font-bold"
                              >
                                تحويل إلى {formNotice.tripType}
                              </button>
                            ) : undefined
                          }
                        >
                          {formNotice.text}
                        </BookingNotice>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 aw-trip-type-grid">
                      {TRIP_TYPE_OPTIONS.map((typeOption) => {
                        const active = formData.tripType === typeOption;
                        return (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() => {
                              // Switching the service adds or removes whole
                              // sections: hold the page where he is standing.
                              keepScrollWhileChanging(() => updateField('tripType', typeOption as TripTypeOption));
                            }}
                            className={`aw-trip-type-option min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors text-center whitespace-normal leading-snug min-w-0 ${
                              active
                                ? 'bg-[#C9A96B] text-[#101010] border-[#C9A96B] font-bold'
                                : 'bg-[#101010] text-[#F6F5F1] border-[#C9A96B]/25 hover:border-[#C9A96B]/60'
                            }`}
                          >
                            {typeOption}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#9A9A96]">
                      لو اخترت «استقبال من المطار» الاتجاه بيتقلب لوحده: من المطار إلى وجهتك.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#9A9A96]">
                      «انتقال داخلي» مشوار من نقطة لنقطة داخل الإسكندرية. «رحلة خاصة أو سياحية» رحلة بترتيبك لوجهة أو مناسبة.
                    </p>
                  </div>

                  {/* Route is the first decision: make the two endpoints read as one journey. */}
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="block text-xs font-bold text-[#DFC89B]">المسار</span>
                    <strong>من أين تبدأ الرحلة وإلى أين؟</strong>
                  </div>
                  <div className="aw-booking-route-fields grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-pickup" className="block font-label text-[#DFC89B] mb-1.5">
                        نقطة التحرك *
                      </label>
                      <div className="relative">
                        {formData.tripType === 'استقبال من المطار' ? (
                          <AirportLocationSelect
                            id="bk-pickup"
                            value={formData.pickupLocation}
                            onChange={(value) => handleAirportEndpointSelection('pickupLocation', 'pickupCity', value)}
                            placeholder="اختر مطار التحرك"
                            className={`w-full min-h-[48px] bg-[#101010] border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none transition-none ${
                              errors.pickupLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                            }`}
                          />
                        ) : (
                          <PlaceAutocomplete
                            variant="single"
                            showLabel={false}
                            id="bk-pickup"
                            icon={<PlacePinIcon className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C9A96B]" aria-hidden="true" />}
                            autoFocus={!isInline && !formData.pickupLocation.trim()}
                            value={formData.pickupLocation}
                            resolvedCity={formData.pickupCity}
                            searchContextCity={!isAirportLocation(formData.dropoffLocation) ? formData.dropoffCity : ''}
                            excludeAirports={isAirportLocation(formData.dropoffLocation)}
                            onChange={(value) => { handleEndpointChange('pickupLocation', value); }}
                            onCityChange={(city) => { if (!rejectedEndpointRef.current) updateField('pickupCity', city); }}
                            onPlaceSelected={(place) => { if (rejectedEndpointRef.current) return; applyPlaceCoordinates('pickup', place); advanceFromField('bk-pickup'); }}
                            onKeyDown={(event) => handleRequiredFieldEnter(event, 'pickupLocation')}
                            pricingRules={pricingRules}
                            placeholder="ادخل مكان التحرك"
                            className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none transition-none ${
                              errors.pickupLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                            }`}
                          />
                        )}
                      </div>
                      {formData.tripType !== 'استقبال من المطار' && (
                        <details className="aw-booking-quick-locations mt-2">
                          <summary>اختيار وجهة شائعة</summary>
                          <div className="flex flex-wrap gap-1.5 pt-2">
                            {QUICK_LOCATIONS.filter((loc) => !(isAirportLocation(formData.dropoffLocation) && isAirportLocation(loc))).map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                onClick={() => { if (handleEndpointChange('pickupLocation', loc)) updateField('pickupCity', getQuickLocationCity(loc)); }}
                                className="text-xs px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#101010] border border-[#C9A96B]/20 text-[#DFC89B] hover:text-white hover:border-[#C9A96B]/50 transition-colors whitespace-nowrap"
                              >
                                {loc}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                      {errors.pickupLocation && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.pickupLocation}
                        </p>
                      )}
                      {formData.tripType !== 'استقبال من المطار' &&
                        renderRouteNotice('pickupLocation', pickupRouteNotice, 'pickupCity')}
                    </div>

                    {/* Flight Fields: Shown ONLY when service is Airport Pickup */}
                    {formData.tripType === 'استقبال من المطار' && (
                      <div className="bg-[#101010]/80 border border-[#C9A96B]/25 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center gap-2 font-label text-[#DFC89B]">
                          <FlightIcon className="h-5 w-5 text-[#C9A96B] shrink-0" />
                          <span>بيانات الرحلة الجوية (اختياري)</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="bk-flight" className="block text-xs text-[#9A9A96] mb-1">
                              رقم الرحلة الجوية
                            </label>
                            <input
                              id="bk-flight"
                              type="text"
                              dir="ltr"
                              autoCapitalize="characters"
                              autoComplete="off"
                              spellCheck={false}
                              placeholder="MS 612"
                              value={formData.flightNumber}
                              onChange={(e) => updateField('flightNumber', e.target.value)}
                              className="w-full min-h-[46px] bg-[#242424] border border-[#C9A96B]/25 rounded-xl px-3.5 py-2 text-sm text-white text-left placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label htmlFor="bk-airline" className="block text-xs text-[#9A9A96] mb-1">
                              شركة الطيران (تلقائي)
                            </label>
                            <input
                              id="bk-airline"
                              type="text"
                              readOnly
                              placeholder="—"
                              value={formData.airline}
                              className="w-full min-h-[46px] bg-[#1B1B1B] border border-[#C9A96B]/20 rounded-xl px-3.5 py-2 text-sm text-[#DFC89B]"
                            />
                          </div>
                        </div>
                        {flightLookup.status === 'known' && flightLookup.airline && (
                          <p className="text-xs text-emerald-300" role="status" aria-live="polite">
                            تم التعرف على {flightLookup.airline.nameAr} · IATA {flightLookup.airline.iata} · ICAO {flightLookup.airline.icao}
                          </p>
                        )}
                        {flightLookup.status === 'unknown' && (
                          <p className="text-xs text-amber-300" role="status" aria-live="polite">
                            رمز الشركة ({flightLookup.iata}) غير معروف. راجع الرقم أو أرسل الطلب بدونه.
                          </p>
                        )}
                        {(flightLookup.status === 'invalid' || flightLookup.status === 'incomplete') && (
                          <p className="text-xs text-amber-300" role="status" aria-live="polite">
                            صيغة غير صحيحة. مثال: MS 612.
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label htmlFor="bk-dropoff" className="block font-label text-[#DFC89B] mb-1.5">
                        الوجهة *
                      </label>
                      <div className="relative">
                        {formData.tripType === 'توصيل إلى المطار' ? (
                          <AirportLocationSelect
                            id="bk-dropoff"
                            value={formData.dropoffLocation}
                            onChange={(value) => handleAirportEndpointSelection('dropoffLocation', 'dropoffCity', value)}
                            placeholder="اختر مطار الوصول"
                            className={`w-full min-h-[48px] bg-[#101010] border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none ${
                              errors.dropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                            }`}
                          />
                        ) : (
                          <PlaceAutocomplete
                            variant="single"
                            showLabel={false}
                            id="bk-dropoff"
                            icon={<PlacePinIcon className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C9A96B]" aria-hidden="true" />}
                            autoFocus={!isInline && Boolean(formData.pickupLocation.trim()) && !formData.dropoffLocation.trim()}
                            value={formData.dropoffLocation}
                            resolvedCity={formData.dropoffCity}
                            searchContextCity={formData.pickupCity}
                            excludeAirports={isAirportLocation(formData.pickupLocation)}
                            onChange={(value) => { handleEndpointChange('dropoffLocation', value); }}
                            onCityChange={(city) => { if (!rejectedEndpointRef.current) updateField('dropoffCity', city); }}
                            onPlaceSelected={(place) => { if (rejectedEndpointRef.current) return; applyPlaceCoordinates('dropoff', place); advanceFromField('bk-dropoff'); }}
                            onKeyDown={(event) => handleRequiredFieldEnter(event, 'dropoffLocation')}
                            pricingRules={pricingRules}
                            placeholder="الوجهة أو مكان الوصول"
                            className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                              errors.dropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                            }`}
                          />
                        )}
                      </div>
                      {formData.tripType !== 'توصيل إلى المطار' && (
                        <details className="aw-booking-quick-locations mt-2">
                          <summary>اختيار وجهة شائعة</summary>
                          <div className="flex flex-wrap gap-1.5 pt-2">
                            {QUICK_LOCATIONS.filter((loc) => !(isAirportLocation(formData.pickupLocation) && isAirportLocation(loc))).map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                onClick={() => { if (handleEndpointChange('dropoffLocation', loc)) updateField('dropoffCity', getQuickLocationCity(loc)); }}
                                className="text-xs px-2.5 py-1.5 min-h-[40px] rounded-lg bg-[#101010] border border-[#C9A96B]/20 text-[#DFC89B] hover:text-white hover:border-[#C9A96B]/50 transition-colors whitespace-nowrap"
                              >
                                {loc}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                      {errors.dropoffLocation && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.dropoffLocation}
                        </p>
                      )}
                      {formData.tripType !== 'توصيل إلى المطار' &&
                        renderRouteNotice('dropoffLocation', dropoffRouteNotice, 'dropoffCity')}
                    </div>
                  </div>

                  {/* Keep schedule as a distinct, immediately scannable decision. */}
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-0.5 -mb-2">
                    <span className="block text-xs font-bold text-[#DFC89B]">موعد الرحلة</span>
                    <strong>حدد اليوم والوقت المناسبين</strong>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <ArabicDateField
                        id="bk-date"
                        label="تاريخ الرحلة *"
                        hintId="bk-date-spoken"
                        value={formData.tripDate}
                        autoFocus={!isInline && !formData.tripDate}
                        invalid={Boolean(errors.tripDate)}
                        min={getLocalDateInputValue()}
                        onChange={(next) => {
                          updateField('tripDate', next);
                          if (/^\d{4}-\d{2}-\d{2}$/.test(next)) advanceFromField('bk-date');
                        }}
                      />
                      {errors.tripDate && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.tripDate}
                        </p>
                      )}
                    </div>

                    <div>
                      <ArabicTimeField
                        id="bk-time"
                        label="وقت الرحلة *"
                        hintId="bk-time-spoken"
                        value={formData.tripTime}
                        autoFocus={!isInline && Boolean(formData.tripDate) && !formData.tripTime}
                        invalid={Boolean(errors.tripTime)}
                        onChange={(next) => {
                          updateField('tripTime', next);
                          if (/^\d{1,2}:\d{2}/.test(next)) advanceFromField('bk-time');
                        }}
                      />
                      {errors.tripTime && (
                        <p role="alert" className="mt-1 text-xs text-red-300">
                          {errors.tripTime}
                        </p>
                      )}
                    </div>
                  </div>


                  {/* Early live fare, before the capacity step. */}
                  <section className="aw-booking-price-panel aw-booking-early-price rounded-2xl border border-[#C9A96B]/45 p-4 space-y-2.5" aria-live="polite" data-testid="early-booking-price">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#DFC89B]">السعر حسب بيانات الرحلة الحالية</p>
                        <p className="mt-1 text-xs text-[#A7AAA7]">محسوب مبدئيًا على {countPassengersAr(pricingSummary.passengersCount ?? 1)} و{countLuggageAr(pricingSummary.luggageCount ?? 0)}</p>
                      </div>
                      <span className="text-xs font-bold text-[#DFC89B]">تحديث مباشر</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-[#C9A96B]/20 pt-3">
                      <span className="text-sm font-semibold text-white">السعر المعتمد للرحلة</span>
                      <strong className="text-xl font-bold text-[#C9A96B] tabular-nums" data-testid="early-booking-price-value">
                        {pricingSummary.outboundPriceEgp !== null ? `${formatEgp(pricingSummary.outboundPriceEgp)}` : outboundAddressOpen ? 'اختر العنوان من القائمة لعرض السعر' : 'السعر بعد مراجعة تفاصيل المسار'}
                      </strong>
                    </div>
                    {formData.hasReturnTrip && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-[#DFC89B]">سعر العودة</span><strong className="text-white tabular-nums">{pricingSummary.returnPriceEgp !== null ? `${formatEgp(pricingSummary.returnPriceEgp)}` : returnAddressOpen ? 'اختر العنوان من القائمة لعرض السعر' : 'بعد مراجعة تفاصيل العودة'}</strong></div>}
                    {pricingSummary.requiresPriceReview || pricingSummary.outboundPriceEgp === null
                      ? <p className="text-xs leading-relaxed text-[#E8C89A]" role="status">هذا المسار يحتاج إلى مراجعة سعرية؛ ولن نعرض رقمًا تقديريًا على أنه سعر نهائي.</p>
                      : <p className="text-xs leading-relaxed text-[#A7AAA7]">السعر بيتحدث تلقائيًا لو غيّرت عدد الركاب أو الحقائب أو تفاصيل المسار.</p>}
                  </section>

                  {(formData.tripType === 'رحلة خاصة أو سياحية' || formData.tripType === 'انتقال داخلي') && (
                    <section className="aw-booking-occasion-card">
                      <label className="aw-booking-occasion-toggle">
                        <input
                          type="checkbox"
                          checked={formData.isSpecialOccasionBooking}
                          onChange={(event) => {
                            updateField('isSpecialOccasionBooking', event.target.checked);
                            if (!event.target.checked) {
                              updateField('occasionType', '');
                              updateField('occasionDetails', '');
                            }
                          }}
                          className="w-4 h-4 rounded accent-[#C9A96B] shrink-0"
                        />
                        <span className="min-w-0">
                          <strong>الرحلة مرتبطة بمناسبة أو ترتيب خاص؟</strong>
                          <small>أخبرنا بالتفاصيل لنجهّز الخدمة بالشكل المناسب</small>
                        </span>
                      </label>
                      {formData.isSpecialOccasionBooking && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                          <div>
                            <label htmlFor="bk-occasion-type" className="block text-xs font-semibold text-[#DFC89B] mb-1.5">طبيعة المناسبة</label>
                            <input
                              id="bk-occasion-type"
                              type="text"
                              value={formData.occasionType}
                              onChange={(event) => updateField('occasionType', event.target.value)}
                              placeholder="حفل زفاف، مناسبة عائلية، جولة سياحية..."
                              className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label htmlFor="bk-occasion-details" className="block text-xs font-semibold text-[#DFC89B] mb-1.5">تفاصيل إضافية</label>
                            <input
                              id="bk-occasion-details"
                              type="text"
                              value={formData.occasionDetails}
                              onChange={(event) => updateField('occasionDetails', event.target.value)}
                              placeholder="أي متطلبات أو تجهيزات خاصة"
                              className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Return Trip Question: Revealed ONLY after core outbound details are complete */}
                  {coreOutboundReady && (
                    <div className="aw-booking-return-card bg-[#101010]/85 border border-[#C9A96B]/25 rounded-2xl p-4 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-subheading text-white">رحلة العودة</p>
                          <p className="text-xs leading-relaxed text-[#9A9A96]">
                            محتاج ترجع؟ ضيفها بضغطة وكمّل بياناتها.
                          </p>
                        </div>
                        {formData.hasReturnTrip ? (
                          <button
                            id="bk-return-remove"
                            type="button"
                            onClick={() => {
                              keepScrollWhileChanging(() => {
                                updateField('hasReturnTrip', false);
                                setErrors((prev) => {
                                  const next = { ...prev };
                                  delete next.returnDate;
                                  delete next.returnTime;
                                  delete next.returnPickupLocation;
                                  delete next.returnDropoffLocation;
                                  return next;
                                });
                              });
                              const nextField = firstFieldNeedingInputAfterReturn();
                              if (nextField) spotlightField(nextField);
                            }}
                            className="shrink-0 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border bg-[#242424] text-[#F6F5F1] border-[#C9A96B]/25 hover:border-[#C9A96B]/60 whitespace-nowrap"
                          >
                            إزالة رحلة العودة
                          </button>
                        ) : (
                          <button
                            id="bk-return-add"
                            type="button"
                            onClick={() => {
                              keepScrollWhileChanging(() => updateField('hasReturnTrip', true));
                              spotlightField('bk-return-date');
                            }}
                            className="shrink-0 min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border bg-[#C9A96B] text-[#101010] border-[#C9A96B] whitespace-nowrap inline-flex items-center justify-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            أضف رحلة العودة
                          </button>
                        )}
                      </div>

                      {formData.hasReturnTrip && (
                        <div className="pt-3 border-t border-[#C9A96B]/20 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-[#DFC89B]">بيانات رحلة العودة *</span>
                            <button
                              type="button"
                              onClick={handleAutoFillReturnFromOutbound}
                              className="text-xs text-[#C9A96B] hover:text-[#DFC89B] inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RoundTripIcon className="h-4 w-4" />
                              <span>عكس مسار الذهاب</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <ArabicDateField
                                id="bk-return-date"
                                label="تاريخ العودة *"
                                hintId="bk-return-date-spoken"
                                value={formData.returnDate}
                                invalid={Boolean(errors.returnDate)}
                                min={formData.tripDate || getLocalDateInputValue()}
                                onChange={(next) => updateField('returnDate', next)}
                              />
                              {errors.returnDate && (
                                <p role="alert" className="mt-1 text-xs text-red-300">
                                  {errors.returnDate}
                                </p>
                              )}
                            </div>

                            <div>
                              <ArabicTimeField
                                id="bk-return-time"
                                label="وقت العودة *"
                                hintId="bk-return-time-spoken"
                                value={formData.returnTime}
                                invalid={Boolean(errors.returnTime)}
                                onChange={(next) => updateField('returnTime', next)}
                              />
                              {errors.returnTime && (
                                <p role="alert" className="mt-1 text-xs text-red-300">
                                  {errors.returnTime}
                                </p>
                              )}
                            </div>

                            <div>
                              <label htmlFor="bk-return-pickup" className="block font-label text-[#DFC89B] mb-1">
                                نقطة التحرك (العودة) *
                              </label>
                              {(isAirportLocation(formData.returnPickupLocation) || (!formData.returnPickupLocation && isAirportLocation(formData.dropoffLocation))) ? (
                                <AirportLocationSelect
                                  id="bk-return-pickup"
                                  value={formData.returnPickupLocation}
                                  onChange={(value) => handleAirportEndpointSelection('returnPickupLocation', 'returnPickupCity', value)}
                                  placeholder="اختر مطار التحرك في العودة"
                                  className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none ${
                                    errors.returnPickupLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                  }`}
                                />
                              ) : (
                                <PlaceAutocomplete
                                  variant="single"
                                  showLabel={false}
                                  id="bk-return-pickup"
                                  value={formData.returnPickupLocation}
                                  resolvedCity={formData.returnPickupCity}
                                  searchContextCity={!isAirportLocation(formData.returnDropoffLocation) ? formData.returnDropoffCity : ''}
                                  excludeAirports={isAirportLocation(formData.returnDropoffLocation)}
                                  onChange={(value) => { handleEndpointChange('returnPickupLocation', value); }}
                                  onCityChange={(city) => { if (!rejectedEndpointRef.current) updateField('returnPickupCity', city); }}
                                  onPlaceSelected={(place) => { if (rejectedEndpointRef.current) return; applyPlaceCoordinates('returnPickup', place); advanceFromField('bk-return-pickup'); }}
                                  onKeyDown={(event) => handleRequiredFieldEnter(event, 'returnPickupLocation')}
                                  pricingRules={pricingRules}
                                  placeholder="اكتب مدينة أو منطقة العودة"
                                  className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                                    errors.returnPickupLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                  }`}
                                />
                              )}
                              {errors.returnPickupLocation && (
                                <p role="alert" className="mt-1 text-xs text-red-300">
                                  {errors.returnPickupLocation}
                                </p>
                              )}
                            </div>

                            <div>
                              <label htmlFor="bk-return-dropoff" className="block font-label text-[#DFC89B] mb-1">
                                الوجهة (العودة) *
                              </label>
                              {(isAirportLocation(formData.returnDropoffLocation) || (!formData.returnDropoffLocation && isAirportLocation(formData.pickupLocation))) ? (
                                <AirportLocationSelect
                                  id="bk-return-dropoff"
                                  value={formData.returnDropoffLocation}
                                  onChange={(value) => handleAirportEndpointSelection('returnDropoffLocation', 'returnDropoffCity', value)}
                                  placeholder="اختر مطار الوصول في العودة"
                                  className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none ${
                                    errors.returnDropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                  }`}
                                />
                              ) : (
                                <PlaceAutocomplete
                                  variant="single"
                                  showLabel={false}
                                  id="bk-return-dropoff"
                                  value={formData.returnDropoffLocation}
                                  resolvedCity={formData.returnDropoffCity}
                                  searchContextCity={formData.returnPickupCity}
                                  excludeAirports={isAirportLocation(formData.returnPickupLocation)}
                                  onChange={(value) => { handleEndpointChange('returnDropoffLocation', value); }}
                                  onCityChange={(city) => { if (!rejectedEndpointRef.current) updateField('returnDropoffCity', city); }}
                                  onPlaceSelected={(place) => { if (rejectedEndpointRef.current) return; applyPlaceCoordinates('returnDropoff', place); advanceFromField('bk-return-dropoff'); }}
                                  onKeyDown={(event) => handleRequiredFieldEnter(event, 'returnDropoffLocation')}
                                  pricingRules={pricingRules}
                                  placeholder="اكتب وجهة العودة"
                                  className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                                    errors.returnDropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                  }`}
                                />
                              )}
                              {errors.returnDropoffLocation && (
                                <p role="alert" className="mt-1 text-xs text-red-300">
                                  {errors.returnDropoffLocation}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ===================================================== */}
                            {page === 1 && (
                <div className={`${dialogMode ? 'sticky bottom-0 z-20' : 'relative z-10'} -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 border-t border-[#C9A96B]/20 bg-[#171717]/95 backdrop-blur-md`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs leading-snug text-[#9A9A96]">الخطوة التالية: تحديد الركاب والحقائب واختيار الفئة المناسبة.</p>
                      <p className="text-xs text-[#DFC89B]">بيانات التواصل هتكون في الخطوة الأخيرة.</p>
                    </div>
                    <button id="bk-next-page" type="button" onClick={handleNextPage} className="shrink-0 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2">
                      <span>متابعة</span><ArrowLeft className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

{/* STAGE 2 — PASSENGERS, LUGGAGE & AUTO VEHICLE/PRICE    */}
              {/* ===================================================== */}
              {page === 2 && (
                <div className="aw-booking-stage aw-booking-stage-capacity space-y-6">
                  <div className="space-y-1">
                    <div className="space-y-1.5 pb-1">
                      <span className="block text-xs font-bold text-[#DFC89B]">اختيار الخدمة المناسبة</span>
                      <h3 className="font-subheading text-white">حدد احتياجك.. وشاهد السعر</h3>
                      <p className="font-sub text-[#C1BEB4]">عدد الركاب والحقائب يساعدنا في تحديد الفئات المناسبة لك، ثم يظهر السعر المعتمد قبل إرسال الطلب.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Passengers counter — the only place passengers are entered */}
                      <div className="bg-[#101010] border border-[#C9A96B]/25 rounded-2xl p-4 space-y-2.5">
                        <label htmlFor="bk-passengers" className="block font-label text-[#DFC89B]">
                          عدد الركاب *
                        </label>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleStepPassengersDelta(-1)}
                            disabled={!formData.passengersCount || Number(formData.passengersCount) <= 1}
                            aria-label="إنقاص عدد الركاب"
                            className="w-12 h-12 rounded-xl bg-[#242424] border border-[#C9A96B]/30 text-[#C9A96B] hover:bg-[#C9A96B] hover:text-[#101010] disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors shrink-0"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <div className="relative flex-1">
                            <PassengerIcon className="absolute right-3 top-3.5 h-5 w-5 text-[#C9A96B] pointer-events-none" />
                            <input
                              id="bk-passengers"
                              autoFocus={!isInline && !formData.passengersCount}
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder="—"
                              aria-required="true"
                              value={formData.passengersCount}
                              onChange={(e) => updateField('passengersCount', e.target.value)}
                              onKeyDown={(e) => handleRequiredFieldEnter(e, 'passengersCount')}
                              className={`w-full min-h-[48px] bg-[#242424] border rounded-xl pr-9 pl-3 py-2 text-center text-base font-bold text-white placeholder:text-[#9A9A96]/60 focus:outline-none tabular-nums ${
                                errors.passengersCount
                                  ? 'border-red-400'
                                  : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                              }`}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStepPassengersDelta(1)}
                            aria-label="زيادة عدد الركاب"
                            className="w-12 h-12 rounded-xl bg-[#242424] border border-[#C9A96B]/30 text-[#C9A96B] hover:bg-[#C9A96B] hover:text-[#101010] flex items-center justify-center transition-colors shrink-0"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        {errors.passengersCount && (
                          <p role="alert" className="text-xs text-red-300">
                            {errors.passengersCount}
                          </p>
                        )}
                      </div>

                    {/* Luggage Counter (allows 0, rejects negative & decimals) */}
                    <div className="bg-[#101010] border border-[#C9A96B]/25 rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <label htmlFor="bk-luggage" className="block font-label text-[#DFC89B]">
                            عدد الحقائب (جميع الحقائب معكم) *
                          </label>
                          <p className="text-xs leading-relaxed text-[#9A9A96]">عدد الحقائب بيحدد الفئة.</p>
                        </div>
                        {formData.luggageCount === '' && (
                          <button
                            type="button"
                            onClick={() => updateField('luggageCount', '0')}
                            className="text-xs text-[#C9A96B] hover:text-[#DFC89B] whitespace-nowrap"
                          >
                            بدون حقائب
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleStepLuggageDelta(-1)}
                          disabled={formData.luggageCount === '0'}
                          aria-label="إنقاص عدد الحقائب"
                          className="w-12 h-12 rounded-xl bg-[#242424] border border-[#C9A96B]/30 text-[#C9A96B] hover:bg-[#C9A96B] hover:text-[#101010] disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors shrink-0"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <div className="relative flex-1">
                          <LuggageIcon className="absolute right-3 top-3.5 h-5 w-5 text-[#C9A96B] pointer-events-none" />
                          <input
                            id="bk-luggage"
                            autoFocus={!isInline && Boolean(formData.passengersCount) && !formData.luggageCount}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="—"
                            aria-required="true"
                            value={formData.luggageCount}
                            onChange={(e) => updateField('luggageCount', e.target.value)}
                            onKeyDown={(e) => handleRequiredFieldEnter(e, 'luggageCount')}
                            className={`w-full min-h-[48px] bg-[#242424] border rounded-xl pr-9 pl-3 py-2 text-center text-base font-bold text-white placeholder:text-[#9A9A96]/60 focus:outline-none tabular-nums ${
                              errors.luggageCount
                                ? 'border-red-400'
                                : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                            }`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleStepLuggageDelta(1)}
                          aria-label="زيادة عدد الحقائب"
                          className="w-12 h-12 rounded-xl bg-[#242424] border border-[#C9A96B]/30 text-[#C9A96B] hover:bg-[#C9A96B] hover:text-[#101010] flex items-center justify-center transition-colors shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      {errors.luggageCount && (
                        <p role="alert" className="text-xs text-red-300">
                          {errors.luggageCount}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Awaiting User Selection Prompt OR Smart Vehicle & Pricing Results */}
                  {!pricingSummary.countsConfirmed ? (
                    <div className="bg-[#101010]/80 border border-[#C9A96B]/25 rounded-2xl p-4 flex items-center gap-3 text-sm text-[#DFC89B]">
                      <Info className="w-4 h-4 text-[#C9A96B] shrink-0" />
                      <span>
                        حدد عدد الركاب وعدد الحقائب أولًا لعرض فئات الخدمة المناسبة والسعر المعتمد.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pricingSummary.outboundCapacity?.noticeAr && (
                        <div
                          role="status"
                          className="bg-[#C9A96B]/12 border border-[#C9A96B]/55 rounded-2xl p-3.5 flex items-start gap-2.5 text-sm text-[#DFC89B]"
                        >
                          <Info className="w-4 h-4 text-[#C9A96B] shrink-0 mt-0.5" />
                          <p className="leading-relaxed">{pricingSummary.outboundCapacity.noticeAr}</p>
                        </div>
                      )}
                      {pricingSummary.outboundCapacity?.exceedsMaxCapacity && (
                        <a
                          href={`https://wa.me/${OFFICIAL_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                            `مرحبًا، أحتاج إلى مراجعة ترتيب خاص لرحلة تتجاوز السعة القياسية. عدد الركاب: ${formData.passengersCount}، وعدد الحقائب: ${formData.luggageCount}. أرجو مراجعة إمكانية التنفيذ.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#242424] hover:bg-[#303030] border border-[#C9A96B]/45 text-[#DFC89B] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4 shrink-0" />
                          طلب ترتيب خاص للحمولة
                        </a>
                      )}

                      {/* Render only capacity-eligible service categories; customers choose a service tier, never a vehicle model. */}
                      {allowedCategories.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:justify-between gap-1 mb-3">
                            <div>
                              <span className="block text-xs font-bold text-[#DFC89B]">الخطوة الأهم</span>
                              <p className="font-label text-[#F2E5C8] flex items-center gap-1.5">
                                <Car className="w-4 h-4 text-[#C9A96B]" />
                                <span>اختر فئة الخدمة</span>
                              </p>
                            </div>
                            <span className="text-xs text-[#9A9A96]">اضغط على الفئة لمشاهدة السعر</span>
                          </div>


                          {formNotice && !formNotice.tripType && (
                            <BookingNotice
                              tone="gold"
                              onClose={() => setFormNotice(null)}
                              closeLabel="إغلاق التنبيه"
                            >
                              {formNotice.text}
                            </BookingNotice>
                          )}
                          {capacityNotice && (
                            <BookingNotice
                              tone="gold"
                              onClose={() => setCapacityNotice(null)}
                              closeLabel="إغلاق تنبيه الفئة"
                            >
                                {SERVICE_CATEGORIES[capacityNotice.from].titleAr} حتى{' '}
                                {SERVICE_CATEGORIES[capacityNotice.from].maxPassengers} ركاب — {countPassengersAr(parseStrictInt(formData.passengersCount))}
                                {(parseStrictInt(formData.luggageCount) ?? 0) > 0 ? ` و${countLuggageAr(parseStrictInt(formData.luggageCount))}` : ''}{' '}
                                يناسبه: {allowedCategories.map((key) => SERVICE_CATEGORIES[key].titleAr).join('، ')}
                                {effectiveCategoryMeta ? `. تم تحديث اختيارك إلى ${effectiveCategoryMeta.titleAr}.` : '.'}
                              </BookingNotice>
                          )}

                          <div
                            className={`grid gap-3 ${
                              allowedCategories.length === 1
                                ? 'grid-cols-1'
                                : allowedCategories.length === 3
                                  ? 'grid-cols-1 sm:grid-cols-3'
                                  : 'grid-cols-1 sm:grid-cols-2'
                            }`}
                          >
                            {allowedCategories.map((catKey) => {
                              const meta = SERVICE_CATEGORIES[catKey];
                              const isSelected = effectiveCategory === catKey;
                              const catQuote = computeBookingPricingSummary(
                                { ...formData, serviceCategory: catKey },
                                pricingRules
                              ).outboundPriceEgp;

                              return (
                                <button
                                  key={catKey}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() => updateField('serviceCategory', catKey)}
                                  className={`aw-service-tier-card text-right rounded-2xl p-4 border transition-all flex flex-col justify-between gap-2.5 ${
                                    isSelected
                                      ? 'bg-[#101010] border-[#C9A96B] ring-1 ring-[#C9A96B]/60'
                                      : 'bg-[#101010]/75 border-[#C9A96B]/25 hover:border-[#C9A96B]/60'
                                  }`}
                                >
                                  <div className="space-y-1.5 w-full">
                                    <div className="flex items-start justify-between gap-2 w-full">
                                      <div>
                                        <p className="text-sm font-bold text-white">{meta.titleAr}</p>
                                        <span dir="ltr" className="font-latin text-xs text-[#C9A96B]">
                                          {meta.titleEn}
                                        </span>
                                      </div>
                                      {isSelected && <span className="inline-flex items-center px-2 py-1 border border-[#C9A96B]/40 rounded-full text-[#DFC89B] text-xs font-bold whitespace-nowrap">اختيارك الحالي</span>}
                                      <span
                                        className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                                          isSelected
                                            ? 'bg-[#C9A96B] border-[#C9A96B] text-[#101010]'
                                            : 'border-[#C9A96B]/35 text-transparent'
                                        }`}
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </span>
                                    </div>
                                    <p className="text-xs text-[#DFC89B] leading-relaxed">
                                      {meta.descriptionAr}
                                    </p>
                                  </div>

                                  <div className="pt-2 border-t border-[#C9A96B]/15 w-full flex items-center justify-between text-xs">
                                    <span className="text-[#9A9A96]">{formData.hasReturnTrip ? 'سعر الذهاب:' : 'سعر الرحلة:'}</span>
                                    <span className="font-bold text-[#C9A96B] tabular-nums">
                                      {catQuote !== null
                                        ? `${formatEgp(catQuote)}`
                                        : 'عرض سعر بعد مراجعة التفاصيل'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {formData.hasReturnTrip && pricingSummary.returnCapacity && (
                        <section className="bg-[#101010] border border-[#C9A96B]/30 rounded-2xl p-4 space-y-3" aria-labelledby="bk-return-category-heading">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <h4 id="bk-return-category-heading" className="text-sm font-bold text-white">فئة خدمة رحلة العودة</h4>
                              <p className="text-xs text-[#9A9A96] leading-relaxed">يمكنك تخصيص فئة مختلفة للعودة؛ وسيُعاد حساب سعرها وفق المسار وقواعد السعة المعتمدة.</p>
                            </div>
                            <button
                              type="button"
                              aria-pressed={formData.returnUseDifferentCategory}
                              onClick={() => {
                                if (formData.returnUseDifferentCategory) {
                                  updateField('returnUseDifferentCategory', false);
                                } else {
                                  updateField('returnServiceCategory', formData.returnServiceCategory || pricingSummary.outboundCapacity?.effectiveCategory || null);
                                  updateField('returnUseDifferentCategory', true);
                                }
                              }}
                              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
                                formData.returnUseDifferentCategory
                                  ? 'bg-[#C9A96B] text-[#101010] border-[#C9A96B]'
                                  : 'bg-[#242424] text-[#DFC89B] border-[#C9A96B]/35 hover:border-[#C9A96B]'
                              }`}
                            >
                              {formData.returnUseDifferentCategory ? 'العودة لنفس فئة الذهاب' : 'اختيار فئة مختلفة للعودة'}
                            </button>
                          </div>
                          {formData.returnUseDifferentCategory && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {pricingSummary.returnCapacity.allowedCategories.map((categoryKey) => {
                                const categoryMeta = SERVICE_CATEGORIES[categoryKey];
                                const selectedReturnCategory =
                                  formData.returnServiceCategory || pricingSummary.outboundCapacity?.effectiveCategory;
                                const isSelected = selectedReturnCategory === categoryKey;
                                const returnCategoryPrice = computeBookingPricingSummary(
                                  {
                                    ...formData,
                                    returnUseDifferentCategory: true,
                                    returnServiceCategory: categoryKey,
                                  },
                                  pricingRules
                                ).returnPriceEgp;

                                return (
                                  <button
                                    key={categoryKey}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => updateField('returnServiceCategory', categoryKey)}
                                    className={`min-h-[76px] rounded-xl border p-3 text-right flex items-center justify-between gap-3 transition-colors ${
                                      isSelected
                                        ? 'bg-[#242424] border-[#C9A96B] ring-1 ring-[#C9A96B]/40'
                                        : 'bg-[#171717] border-[#C9A96B]/20 hover:border-[#C9A96B]/60'
                                    }`}
                                  >
                                    <span className="min-w-0">
                                      <span className="block text-sm font-bold text-white">{categoryMeta.titleAr}</span>
                                      <span dir="ltr" className="block text-xs text-[#C9A96B]">{categoryMeta.titleEn}</span>
                                      <span className="block mt-1 text-xs text-[#9A9A96]">
                                        {returnCategoryPrice !== null
                                          ? `سعر العودة: ${formatEgp(returnCategoryPrice)}`
                                          : 'السعر بعد مراجعة تفاصيل العودة'}
                                      </span>
                                    </span>
                                    <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                      isSelected ? 'bg-[#C9A96B] border-[#C9A96B] text-[#101010]' : 'border-[#C9A96B]/40 text-transparent'
                                    }`}>
                                      <Check className="w-3.5 h-3.5" />
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </section>
                      )}

                      {/* Single Representative Vehicle Visual (Auto-Allocated — Zero Customer Model Choice) */}
                      {pricingSummary.outboundAllocation && (
                        <div className="bg-[#101010] border border-[#C9A96B]/30 rounded-2xl overflow-hidden">
                          <div className="grid grid-cols-1 sm:grid-cols-12 items-center">
                            <div className="sm:col-span-5 relative aspect-video w-full overflow-hidden bg-[#171717]">
                              <img
                                key={pricingSummary.outboundAllocation.representativeVehicleId}
                                src={
                                  REPRESENTATIVE_IMAGES_BY_MODEL_ID[
                                    pricingSummary.outboundAllocation.representativeVehicleId
                                  ]
                                }
                                alt={describeVerifiedFleetImageAlt(pricingSummary.outboundAllocation.representativeVehicleId)}
                                width={1000}
                                height={558}
                                loading="eager"
                                decoding="async"
                                className="w-full h-full object-cover object-center"
                              />
                            </div>
                            <div className="sm:col-span-7 p-4 space-y-2 text-right">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-label text-[#C9A96B] font-semibold">
                                  الصورة التمثيلية للفئة المخصصة
                                </span>

                              </div>
                              <p className="text-sm font-bold text-white">
                                {effectiveCategoryMeta?.fullLabelAr}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Live Prominent Price Box */}
                      <div className="aw-booking-price-panel bg-[#101010] border border-[#C9A96B]/45 rounded-2xl p-4 sm:p-5 space-y-3 text-sm">
                        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#C9A96B]/20">
                          <span className="block text-xs font-bold text-[#DFC89B]">التكلفة حسب تفاصيل رحلتك</span>
                          <strong>السعر المعتمد</strong>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#DFC89B]">{formData.hasReturnTrip ? 'سعر الذهاب:' : 'سعر الرحلة:'}</span>
                          <span className="font-bold text-white tabular-nums">
                            {pricingSummary.outboundPriceEgp !== null
                              ? `${formatEgp(pricingSummary.outboundPriceEgp)}`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                        {formData.hasReturnTrip && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#DFC89B]">سعر العودة:</span>
                            <span className="font-bold text-white tabular-nums">
                              {pricingSummary.returnPriceEgp !== null
                                ? `${formatEgp(pricingSummary.returnPriceEgp)}`
                                : QUOTE_REVIEW_MESSAGE_AR}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#C9A96B]/25">
                          <span className="font-semibold text-[#F2E5C8]">إجمالي الرحلة:</span>
                          <span className="text-base sm:text-lg font-bold text-[#C9A96B] tabular-nums">
                            {pricingSummary.totalPriceEgp !== null
                              ? `${formatEgp(pricingSummary.totalPriceEgp)}`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {page === 2 && (
                <div className={`${dialogMode ? 'sticky bottom-0 z-20' : 'relative z-10'} -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 border-t border-[#C9A96B]/20 bg-[#171717]/95 backdrop-blur-md`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs leading-snug text-[#9A9A96]">{effectiveCategoryMeta?.fullLabelAr || 'الفئة المناسبة لرحلتك'}</p>
                      <p className="text-sm font-bold text-[#C9A96B] tabular-nums">
                        {pricingSummary.totalPriceEgp !== null ? `${formatEgp(pricingSummary.totalPriceEgp)}` : QUOTE_REVIEW_MESSAGE_AR}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => handlePreviousPage(1)} className="min-h-[48px] px-4 py-2 rounded-xl border border-[#C9A96B]/30 text-[#DFC89B] text-sm font-semibold">رجوع</button>
                      <button id="bk-next-customer" type="button" onClick={handleNextCapacityPage} className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm shadow-lg inline-flex items-center justify-center gap-2">
                        <span>متابعة لبياناتك</span><ArrowLeft className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ===================================================== */}
              {/* STEP 3 — CUSTOMER DETAILS, SUMMARY & SEND             */}
              {/* ===================================================== */}
              {page === 3 && (
                <div className="aw-booking-stage aw-booking-stage-review space-y-6">
                  <div className="space-y-1">
                    <button type="button" onClick={() => handlePreviousPage(2)} className="mb-2 min-h-[40px] inline-flex items-center gap-1.5 text-xs text-[#DFC89B] hover:text-white"><ArrowLeft className="h-3.5 w-3.5 rotate-180" /> رجوع لاختيار السيارة والسعر</button>
                    <h3 className="font-subheading text-white">بيانات العميل ومراجعة الطلب</h3>
                    <p className="font-sub text-[#C1BEB4]">
                      خطوة أخيرة: راجع بيانات الرحلة والسعر، ثم أرسل طلبك.
                    </p>
                  </div>

                  {/* Customer Info Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-fullname" className="block font-label text-[#DFC89B] mb-1.5">
                        الاسم بالكامل *
                      </label>
                      <div className="relative">
                        <UserIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-fullname"
                          name="name"
                          autoFocus={!isInline && !formData.fullName.trim()}
                          type="text"
                          required
                          autoComplete="name"
                          enterKeyHint="next"
                          placeholder="الاسم الثلاثي"
                          value={formData.fullName}
                          onChange={(e) => updateField('fullName', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'fullName')}
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                            errors.fullName
                              ? 'border-red-400'
                              : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      {errors.fullName && (
                        <p role="alert" className="mt-1 text-xs text-red-300">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="bk-phone" className="block font-label text-[#DFC89B] mb-1.5">
                        رقم الهاتف *
                      </label>
                      <div className="relative">
                        <PhoneIcon className="absolute right-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-phone"
                          name="tel"
                          autoFocus={!isInline && Boolean(formData.fullName.trim()) && !formData.phone.trim()}
                          type="tel"
                          dir="ltr"
                          required
                          autoComplete="tel"
                          enterKeyHint="send"
                          placeholder="+20 100 000 0000"
                          value={formData.phone}
                          onChange={(e) => updateField('phone', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'phone')}
                          onBlur={validatePhoneOnBlur}
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white text-left placeholder:text-[#9A9A96]/60 focus:outline-none ${
                            errors.phone
                              ? 'border-red-400'
                              : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      {errors.phone && (
                        <p role="alert" className="mt-1 text-xs text-red-300">
                          {errors.phone}
                        </p>
                      )}
                    </div>

                  </div>

                  {/* Condensed Review Summary + Prominent Vehicle & Price Card */}
                  <div className="bg-[#101010] border border-[#C9A96B]/45 rounded-2xl p-4 sm:p-5 space-y-4">
                    {/* Route & Schedule Summary */}
                    <div className="space-y-2 pb-3 border-b border-[#C9A96B]/15 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[#C9A96B] font-semibold">ملخص الرحلة</span>
                        <button
                          type="button"
                          onClick={() => { setPage(1); focusField('bk-pickup'); }}
                          className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل الرحلة</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#DFC89B] font-medium">{formData.tripType}</span>
                        <span className="text-white tabular-nums">
                          {formatArabicLongDate(formData.tripDate)} · {formatReadableTime(formData.tripTime)}
                        </span>
                      </div>

                      <p className="text-white">
                        {formData.pickupLocation} <span className="text-[#C9A96B] mx-1">←</span>{' '}
                        {formData.dropoffLocation}
                      </p>

                      {formData.tripType === 'استقبال من المطار' &&
                        (formData.airline.trim() || formData.flightNumber.trim()) && (
                          <p className="text-xs text-[#DFC89B]">
                            {[
                              formData.airline.trim() ? `الطيران: ${formData.airline.trim()}` : '',
                              formData.flightNumber.trim()
                                ? `الرحلة: ${formData.flightNumber.trim()}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}

                      {formData.hasReturnTrip && (
                        <div className="pt-2 border-t border-[#C9A96B]/10 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-[#DFC89B] font-semibold">رحلة العودة</span>
                            <span className="text-xs text-white tabular-nums">
                              {formatArabicLongDate(formData.returnDate)} ·{' '}
                              {formatReadableTime(formData.returnTime)}
                            </span>
                          </div>
                          <p className="text-white text-xs sm:text-sm">
                            {formData.returnPickupLocation}{' '}
                            <span className="text-[#C9A96B] mx-1">←</span>{' '}
                            {formData.returnDropoffLocation}
                          </p>
                          {pricingSummary.returnCapacity && (
                            <p className="text-xs text-[#DFC89B]">
                              فئة خدمة العودة: {SERVICE_CATEGORIES[pricingSummary.returnCapacity.effectiveCategory].fullLabelAr}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Vehicle & Capacity Summary (Read-only with Edit returning to original input) */}
                    <div className="space-y-2 pb-3 border-b border-[#C9A96B]/15 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-label text-[#C9A96B] font-semibold">السيارة والسعة</span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => { setPage(2); focusField('bk-passengers'); }}
                            className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>
                              تعديل الركاب والسيارة
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-white tabular-nums">
                          {countPassengersAr(pricingSummary.passengersCount)} · {countLuggageAr(pricingSummary.luggageCount)}
                        </span>
                        <span className="text-[#DFC89B] font-bold">
                          {effectiveCategoryMeta?.fullLabelAr || 'بعد المراجعة'}
                        </span>
                      </div>

                      {pricingSummary.outboundAllocation && (
                        <div className="flex items-center gap-3 pt-1">
                          <div className="w-24 aspect-video rounded-lg overflow-hidden bg-[#171717] shrink-0 border border-[#C9A96B]/25">
                            <img
                              key={pricingSummary.outboundAllocation.representativeVehicleId}
                              src={
                                REPRESENTATIVE_IMAGES_BY_MODEL_ID[
                                  pricingSummary.outboundAllocation.representativeVehicleId
                                ]
                              }
                              alt={describeVerifiedFleetImageAlt(pricingSummary.outboundAllocation.representativeVehicleId)}
                              width={1000}
                              height={558}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover object-center"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Prominent Pricing Box */}
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9A9A96]">{formData.hasReturnTrip ? 'سعر الذهاب:' : 'سعر الرحلة:'}</span>
                        <span className="text-white font-semibold tabular-nums">
                          {pricingSummary.outboundPriceEgp !== null
                            ? `${formatEgp(pricingSummary.outboundPriceEgp)}`
                            : QUOTE_REVIEW_MESSAGE_AR}
                        </span>
                      </div>
                      {formData.hasReturnTrip && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#9A9A96]">سعر العودة:</span>
                          <span className="text-white font-semibold tabular-nums">
                            {pricingSummary.returnPriceEgp !== null
                              ? `${formatEgp(pricingSummary.returnPriceEgp)}`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C9A96B]/25">
                        <span className="font-subheading text-white">الإجمالي النهائي:</span>
                        <span className="text-lg sm:text-xl font-bold text-[#C9A96B] tabular-nums">
                          {pricingSummary.totalPriceEgp !== null
                            ? `${formatEgp(pricingSummary.totalPriceEgp)}`
                            : QUOTE_REVIEW_MESSAGE_AR}
                        </span>
                      </div>
                    </div>
                  </div>

                  {pendingBooking && (
                    <PendingBookingNoticeCard
                      entry={pendingBooking}
                      onDismiss={() => void dismissPendingBooking()}
                    />
                  )}

                  {/* One submit for the whole form. The notice is a line under
                      the button, not a gate: sending the form is the consent. */}
                  <div className={`${dialogMode ? 'sticky bottom-0 z-20' : 'relative z-10'} -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 space-y-2 border-t border-[#C9A96B]/20 bg-[#171717]/95 backdrop-blur-md`}>
                    {submissionError && <div role="alert" aria-live="assertive" className="rounded-xl border border-red-400 bg-[#101010] px-3.5 py-3 text-sm leading-relaxed text-red-300"><p className="font-bold">تعذر إكمال الإرسال</p><p className="mt-1">{submissionError}</p><p className="mt-1 text-xs text-red-300">بياناتك ما زالت في الاستمارة؛ راجع الاتصال وحاول الإرسال مرة أخرى.</p></div>}
                    <ReassuranceLines />
                    <button
                      id="bk-submit"
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full min-h-[52px] px-8 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-base shadow-lg inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>أرسل طلب الحجز</span>
                    </button>
                    <p className="text-xs leading-relaxed text-[#DFC89B]">
                      ده طلب مبدئي، هنراجع التفاصيل ونأكدلك الرحلة على واتساب على نفس الرقم.
                    </p>
                    <p className="text-xs leading-relaxed text-[#9A9A96]">
                      بضغط «أرسل طلب الحجز» نستخدم بياناتك لتنفيذ هذه الرحلة والتواصل معك بشأنها فقط، وفقًا لـ
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[#DFC89B]">سياسة الخصوصية</a>.
                    </p>
                  </div>
                </div>
              )}

            </form>
          )}

          {/* The booking form is the page's own form here, so the share control
              sits under it instead of at the far end of the footer. */}
          {isInline && (
            <div className="border-t border-[#C9A96B]/20 pt-4 mt-2">
              <BookingShareButton variant="inline" className="w-full" />
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
