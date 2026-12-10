import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PlaceAutocomplete } from './DeferredPlaceAutocomplete';
import { PricingRule, ServiceCategoryKey } from '../types';
import { auth, signInAnonymously } from '../lib/firebaseAuth';
import { db, doc, setDoc } from '../lib/firebaseFirestore';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Users,
  Briefcase,
  Phone,
  Building2,
  User as UserIcon,
  Plane,
  Car,
  Check,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Edit3,
  ExternalLink,
  CheckCircle2,
  Plus,
  Minus,
  Send,
  Info,
} from 'lucide-react';
import {
  DAILY_RENTAL_PACKAGES,
  OFFICIAL_TEL_HREF,
  OFFICIAL_WHATSAPP_NUMBER,
  QUOTE_REVIEW_MESSAGE_AR,
  SERVICE_CATEGORIES,
  VEHICLE_ALLOCATION_DISCLAIMER_AR,
  DailyRentalPackageId,
  allocateVehicleForTrip,
  getDailyRentalPackage,
  buildDailyRentalWhatsAppMessage,
  buildDailyRentalWhatsAppUrl,
  evaluateVehicleCapacity,
  getLocalDateInputValue,
  isAirportLocation,
} from '../lib/bookingEngine';
import { REPRESENTATIVE_IMAGES_BY_MODEL_ID } from '../data/verifiedFleet';
import { BOOKING_DRAFT_TTL_MS, isBookingDraftExpiryValid } from '../lib/bookingDraft';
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
  validateSectionA,
  validateSectionB,
  validateSectionC,
  isValidPhoneInput,
  validateWhatsAppBookingForm,
  buildStructuredWhatsAppBookingMessage,
  buildWhatsAppClickToChatUrl,
  buildWhatsAppWebFallbackUrl,
  openWhatsAppSafely,
  formatReadableDate,
  formatReadableTime,
  inferTripTypeFromRoute,
  parseStrictInt,
} from '../lib/whatsappBooking';

export type BookingFlowMode = 'transfer' | 'daily_rental';
type WizardStep = 1 | 2 | 3;

interface BookingModalProps {
  isOpen: boolean;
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
  openedFromQuickBar?: boolean;
  openTriggerNonce?: number;
  returnToStepAfterEdit?: WizardStep | null;
  onClearReturnStep?: () => void;
  onEditPassengersAtEntry?: (fromStep: 2 | 3) => void;
  onBookingSubmitted?: () => void;
}

const DRAFT_STORAGE_KEY = 'alwakeel_booking_draft_v4';
const SUBMISSION_STORAGE_KEY = DRAFT_STORAGE_KEY + '_submission_id_' + BOOKING_CONSENT_VERSION;

const QUICK_LOCATIONS = [
  'الإسكندرية',
  'مطار برج العرب الدولي',
  'مطار القاهرة الدولي',
  'مطار سفنكس الدولي',
  'مطار العلمين الدولي (DBB)',
  'الساحل الشمالي / مارينا',
];

const DEFAULT_FORM_DATA: WhatsAppBookingFormData = {
  tripType: 'توصيل إلى المطار',
  pickupLocation: 'الإسكندرية',
  dropoffLocation: 'مطار برج العرب الدولي',
  pickupCity: 'الإسكندرية',
  dropoffCity: 'برج العرب',
  additionalStops: [],
  tripDate: '',
  tripTime: '',
  isSpecialOccasionBooking: false,
  occasionType: '',
  occasionDetails: '',
  airline: '',
  flightNumber: '',
  actualArrivalTime: '',
  hasReturnTrip: false,
  returnDate: '',
  returnTime: '',
  returnPickupLocation: '',
  returnDropoffLocation: '',
  returnPickupCity: '',
  returnDropoffCity: '',
  returnAirline: '',
  returnFlightNumber: '',
  returnActualArrivalTime: '',
  returnUseDifferentCategory: false,
  returnServiceCategory: null,
  passengersCount: '',
  passengersFromQuickBar: false,
  luggageCount: '',
  serviceCategory: null,
  fullName: '',
  phone: '',
  isCompanyBooking: false,
  companyName: '',
  notes: '',
};

function getQuickLocationCity(value: string): string {
  if (value.includes('القاهرة')) return 'القاهرة';
  if (value.includes('سفنكس')) return 'الجيزة';
  if (value.includes('العلمين')) return 'العلمين';
  if (value.includes('الساحل')) return 'الساحل الشمالي';
  if (value.includes('برج العرب')) return 'برج العرب';
  if (value.includes('الإسكندرية')) return 'الإسكندرية';
  return '';
}

function sanitizeIntegerInput(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

function loadSessionDraft(): { formData: WhatsAppBookingFormData; step: WizardStep } | null {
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
      additionalStops: Array.isArray(parsed.formData.additionalStops)
        ? parsed.formData.additionalStops.filter((stop): stop is string => typeof stop === 'string').slice(0, 3)
        : [],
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
      passengersFromQuickBar: Boolean(parsed.formData.passengersFromQuickBar),
      luggageCount:
        typeof parsed.formData.luggageCount === 'string'
          ? sanitizeIntegerInput(parsed.formData.luggageCount)
          : '',
    };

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

    const validStep: WizardStep =
      parsed.step && [1, 2, 3].includes(parsed.step) ? (parsed.step as WizardStep) : 1;

    return { formData: merged, step: validStep };
  } catch {
    return null;
  }
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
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
  openedFromQuickBar = false,
  openTriggerNonce = 0,
  returnToStepAfterEdit = null,
  onClearReturnStep,
  onEditPassengersAtEntry,
  onBookingSubmitted,
}) => {
  const initialDraft = useMemo(() => loadSessionDraft(), []);

  const [bookingMode, setBookingMode] = useState<BookingFlowMode>(initialBookingMode);
  const [step, setStep] = useState<WizardStep>(initialDraft?.step || 1);
  const [formData, setFormData] = useState<WhatsAppBookingFormData>(
    initialDraft?.formData || DEFAULT_FORM_DATA
  );
  const [errors, setErrors] = useState<BookingValidationErrors>({});

  // Daily Rental State (preserved functional flow)
  const [dailyPackageId, setDailyPackageId] = useState<DailyRentalPackageId>('daily-rental-8h');
  const [dailyUsageDate, setDailyUsageDate] = useState<string>('');
  const [dailyStartTime, setDailyStartTime] = useState<string>('');
  const [dailyName, setDailyName] = useState<string>('');
  const [dailyPhone, setDailyPhone] = useState<string>('');
  const [dailyNotes, setDailyNotes] = useState<string>('');
  const [dailyErrors, setDailyErrors] = useState<Record<string, string>>({});
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionLockRef = useRef(false);
  const pendingSubmissionIdResetRef = useRef(false);
  const submissionBookingIdRef = useRef<string | null>(null);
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
  const [preparedSubmission, setPreparedSubmission] = useState<{
    mode: BookingFlowMode;
    bookingId: string;
    waUrl: string;
    waWebUrl: string;
    openedProgrammatically: boolean;
    persistenceWarning?: string | null;
    confirmed?: boolean;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ formData, step, expiresAt: Date.now() + BOOKING_DRAFT_TTL_MS }));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData, step]);

  useEffect(() => {
    if (!isOpen) return;

    if (preparedSubmission?.confirmed) {
      submissionBookingIdRef.current = null;
      try { window.sessionStorage.removeItem(SUBMISSION_STORAGE_KEY); } catch {}
      setFormData(DEFAULT_FORM_DATA);
      setStep(1);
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
    setErrors({});
    setDailyErrors({});
    setConsentError(null);
    setConsentAccepted(false);
    setPreparedSubmission(null);
    setIsSubmitting(false);

    const hasExplicitRoute = Boolean(preselectedOrigin || preselectedDestination);

    if (openedFromQuickBar && returnToStepAfterEdit) {
      const nextStep: WizardStep =
        returnToStepAfterEdit === 3 &&
        isCoreOutboundTripReady(formData) &&
        parseStrictInt(formData.luggageCount) !== null
          ? 3
          : isCoreOutboundTripReady(formData)
            ? 2
            : 1;
      setStep(nextStep);
      onClearReturnStep?.();
    } else {
      // Every fresh booking opens at the beginning; draft values remain preserved.
      setStep(1);
    }

    setFormData((prev) => {
      const nextOrigin = preselectedOrigin || prev.pickupLocation || 'الإسكندرية';
      const nextDest = preselectedDestination || prev.dropoffLocation || 'مطار برج العرب الدولي';
      const nextTripType = hasExplicitRoute
        ? inferTripTypeFromRoute(nextOrigin, nextDest)
        : prev.tripType;

      const nextFromQuickBar =
        openTriggerNonce > 0 ? Boolean(openedFromQuickBar) : Boolean(prev.passengersFromQuickBar);

      const nextPaxStr = openedFromQuickBar
        ? String(preselectedPassengers && preselectedPassengers >= 1 ? preselectedPassengers : 2)
        : prev.passengersCount;

      const paxNum = parseStrictInt(nextPaxStr);
      const bagsNum = parseStrictInt(prev.luggageCount);
      let nextCategory: ServiceCategoryKey | null =
        preselectedCategory ?? (openTriggerNonce > 0 && !openedFromQuickBar ? null : prev.serviceCategory);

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
        passengersFromQuickBar: nextFromQuickBar,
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
    openedFromQuickBar,
    returnToStepAfterEdit,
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
  const previousVisibleStepRef = useRef<WizardStep | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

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
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      previousVisibleStepRef.current = null;
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const container = bookingScrollRef.current;
      if (!container) return;

      const previousStep = previousVisibleStepRef.current;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (previousStep === null || step === 1 || bookingMode === 'daily_rental') {
        container.scrollTo({ top: 0, behavior: 'auto' });
      } else if (previousStep !== step) {
        const stage = container.querySelector<HTMLElement>('.aw-booking-stage');
        if (stage) {
          const top = Math.max(0, container.scrollTop + stage.getBoundingClientRect().top - container.getBoundingClientRect().top - 12);
          container.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      }
      previousVisibleStepRef.current = step;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, step, bookingMode]);

  const pricingSummary = useMemo(
    () => computeBookingPricingSummary(formData, pricingRules),
    [formData, pricingRules]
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
      setErrors((previous) => ({ ...previous, [field]: 'لا يجوز الحجز من مطار إلى مطار؛ يجب أن تكون إحدى الجهتين مدينة أو عنوانًا غير مطار.' }));
      return;
    }
    updateField(field, value);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const updateField = <K extends keyof WhatsAppBookingFormData>(
    field: K,
    value: WhatsAppBookingFormData[K]
  ) => {
    resetSubmissionBookingId();
    setFormData((prev) => {
      const next: WhatsAppBookingFormData = { ...prev, [field]: value };

      const coordinateFieldsByLocation: Partial<Record<keyof WhatsAppBookingFormData, (keyof WhatsAppBookingFormData)[]>> = {
        pickupLocation: ['pickupLatitude', 'pickupLongitude'],
        dropoffLocation: ['dropoffLatitude', 'dropoffLongitude'],
        returnPickupLocation: ['returnPickupLatitude', 'returnPickupLongitude'],
        returnDropoffLocation: ['returnDropoffLatitude', 'returnDropoffLongitude'],
      };
      coordinateFieldsByLocation[field]?.forEach((coordinateField) => { delete next[coordinateField]; });

      if (field === 'tripType') {
        // Keep the route direction consistent with the selected airport service.
        // The default route is city -> airport; selecting airport pickup must
        // reverse both endpoints and their geocoding metadata as one operation.
        const shouldReverseForAirportPickup =
          value === 'استقبال من المطار' &&
          isAirportLocation(next.dropoffLocation) &&
          !isAirportLocation(next.pickupLocation);
        const shouldReverseForAirportDropoff =
          value === 'توصيل إلى المطار' &&
          isAirportLocation(next.pickupLocation) &&
          !isAirportLocation(next.dropoffLocation);

        if (shouldReverseForAirportPickup || shouldReverseForAirportDropoff) {
          const pickupLocation = next.pickupLocation;
          const pickupCity = next.pickupCity;
          const pickupLatitude = next.pickupLatitude;
          const pickupLongitude = next.pickupLongitude;

          next.pickupLocation = next.dropoffLocation;
          next.pickupCity = next.dropoffCity || '';
          next.pickupLatitude = next.dropoffLatitude;
          next.pickupLongitude = next.dropoffLongitude;

          next.dropoffLocation = pickupLocation;
          next.dropoffCity = pickupCity || '';
          next.dropoffLatitude = pickupLatitude;
          next.dropoffLongitude = pickupLongitude;
        }

        if (value !== 'استقبال من المطار') {
          next.airline = '';
          next.flightNumber = '';
          next.actualArrivalTime = '';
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
          next.serviceCategory = outAlloc.effectiveCategory;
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

  if (!isOpen) return null;

  const activeDailyPackage = getDailyRentalPackage(dailyPackageId);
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

  const validateStep = (s: WizardStep): BookingValidationErrors => {
    if (s === 1) return validateSectionB(formData);
    if (s === 2) return validateSectionC(formData);
    return validateSectionA(formData);
  };

  // Required-field keyboard flow across all three booking stages.
  const getRequiredFieldSequence = () => [
    { key: 'pickupLocation' as const, id: 'bk-pickup', step: 1 as WizardStep },
    { key: 'dropoffLocation' as const, id: 'bk-dropoff', step: 1 as WizardStep },
    { key: 'tripDate' as const, id: 'bk-date', step: 1 as WizardStep },
    { key: 'tripTime' as const, id: 'bk-time', step: 1 as WizardStep },
    ...(formData.hasReturnTrip ? [
      { key: 'returnDate' as const, id: 'bk-return-date', step: 1 as WizardStep },
      { key: 'returnTime' as const, id: 'bk-return-time', step: 1 as WizardStep },
      { key: 'returnPickupLocation' as const, id: 'bk-return-pickup', step: 1 as WizardStep },
      { key: 'returnDropoffLocation' as const, id: 'bk-return-dropoff', step: 1 as WizardStep },
    ] : []),
    ...(!formData.passengersFromQuickBar ? [
      { key: 'passengersCount' as const, id: 'bk-passengers', step: 2 as WizardStep },
    ] : []),
    { key: 'luggageCount' as const, id: 'bk-luggage', step: 2 as WizardStep },
    { key: 'fullName' as const, id: 'bk-fullname', step: 3 as WizardStep },
    { key: 'phone' as const, id: 'bk-phone', step: 3 as WizardStep },
  ];

  const focusField = (id: string, targetStep: WizardStep) => {
    if (step !== targetStep) setStep(targetStep);
    window.setTimeout(() => document.getElementById(id)?.focus(), 60);
  };

  const focusFirstInvalidBookingField = (validationErrors: BookingValidationErrors) => {
    const firstInvalid = getRequiredFieldSequence().find(({ key }) => Boolean(validationErrors[key]));
    if (firstInvalid) focusField(firstInvalid.id, firstInvalid.step);
  };

  const advanceToNextRequiredField = (currentKey: keyof WhatsAppBookingFormData) => {
    const sequence = getRequiredFieldSequence();
    const currentIndex = sequence.findIndex(({ key }) => key === currentKey);
    if (currentIndex < 0) return;
    const validation = validateWhatsAppBookingForm(formData);
    if (validation.errors[currentKey]) return;
    if (currentKey === 'tripTime' && coreOutboundReady) {
      window.setTimeout(() => document.getElementById('bk-return-no')?.focus(), 60);
      return;
    }
    const nextField = sequence.slice(currentIndex + 1).find(({ key }) => Boolean(validation.errors[key]));
    if (nextField) {
      focusField(nextField.id, nextField.step);
      return;
    }
    const nextInSequence = sequence[currentIndex + 1];
    if (nextInSequence) focusField(nextInSequence.id, nextInSequence.step);
    else focusField('bk-booking-consent', 3);
  };

  const handleRequiredFieldEnter = (
    event: React.KeyboardEvent<HTMLInputElement>,
    field: keyof WhatsAppBookingFormData
  ) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    advanceToNextRequiredField(field);
  };

  const handleGoToStep = (targetStep: WizardStep) => {
    if (targetStep < step) {
      setStep(targetStep);
      return;
    }

    for (let s = step; s < targetStep; s++) {
      const stepErr = validateStep(s as WizardStep);
      if (Object.keys(stepErr).length > 0) {
        setErrors((prev) => ({ ...prev, ...stepErr }));
        setStep(s as WizardStep);
        const invalidField = getRequiredFieldSequence().find(
          (field) => field.step === s && Boolean(stepErr[field.key])
        );
        if (invalidField) {
          window.setTimeout(() => {
            const element = document.getElementById(invalidField.id);
            element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            element?.focus({ preventScroll: true });
          }, 100);
        }
        return;
      }
    }

    if (targetStep === 3) {
      const err1 = validateSectionB(formData);
      const err2 = validateSectionC(formData);
      const combined = { ...err1, ...err2 };
      if (Object.keys(combined).length > 0) {
        setErrors(combined);
        setStep(Object.keys(err1).length > 0 ? 1 : 2);
        return;
      }
    }

    setStep(targetStep);
    const validation = validateWhatsAppBookingForm(formData);
    window.setTimeout(() => {
      const firstForStep = getRequiredFieldSequence().find(
        (field) => field.step === targetStep && Boolean(validation.errors[field.key])
      );
      if (firstForStep) {
        const field = document.getElementById(firstForStep.id);
        field?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
        field?.focus({ preventScroll: true });
      }
    }, 60);
  };

  const handleNext = () => {
    if (step < 3) {
      handleGoToStep((step + 1) as WizardStep);
    }
  };

  const persistBookingBeforeWhatsApp = async (bookingId: string, mode: BookingFlowMode) => {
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
    if (!consentAccepted) throw new Error('booking_consent_required');
    bookingRecord.privacyConsentAccepted = true;
    bookingRecord.privacyConsentVersion = BOOKING_CONSENT_VERSION;

    const serverSubmission = await createServerAuthoritativeBooking({
      bookingId,
      mode,
      record: bookingRecord,
      ...(mode === 'daily_rental' ? { packageId: dailyPackageId } : {
        additionalStops: formData.additionalStops,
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
    void setDoc(doc(db, 'customers', customerId), customerProfile, { merge: true })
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
            ? `${totalPrice.toLocaleString('en-US')} جنيه مصري`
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
                ? `${savedRecord.returnPrice.toLocaleString('en-US')} جنيه مصري`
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
    try {
      const pushRef = doc(db, 'pushQueue', notificationId);
      await setDoc(pushRef, {
        targetUid: customerId, bookingId, title: 'تم استلام طلب الحجز', body: notificationBody,
        type: 'booking_received', targetRoute: 'my-bookings', createdAt, status: 'pending', attempts: 0,
      });
    } catch (error) { console.warn('Booking saved, but push queue failed:', error); }
    try { onBookingSubmitted?.(); } catch (error) { console.warn('Post-booking callback failed:', error); }
    try { window.sessionStorage.removeItem(DRAFT_STORAGE_KEY); } catch { /* ignore */ }
    return savedRecord;
  };

  const handleSubmitTripBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || submissionLockRef.current) return;
    const validation = validateWhatsAppBookingForm(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      focusFirstInvalidBookingField(validation.errors);
      return;
    }
    if (!consentAccepted) {
      setConsentError('يرجى الموافقة على معالجة بيانات الحجز وسياسة الخصوصية للمتابعة.');
      window.setTimeout(() => document.getElementById('bk-booking-consent')?.focus(), 0);
      return;
    }
    setConsentError(null);
    submissionLockRef.current = true;
    setIsSubmitting(true);
    const bookingId = getStableSubmissionBookingId();
    // Reserve the tab during the user's click so the browser does not block
    // WhatsApp navigation after the server-authoritative booking write completes.
    const whatsappTab = window.open('about:blank', '_blank');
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
      const message = buildStructuredWhatsAppBookingMessage(formData, authoritativeSummary);
      const waUrl = buildWhatsAppClickToChatUrl(message);
      const waWebUrl = buildWhatsAppWebFallbackUrl(message);
      let openedProgrammatically = false;
      if (whatsappTab && !whatsappTab.closed) {
        whatsappTab.opener = null;
        whatsappTab.location.href = waUrl;
        openedProgrammatically = true;
      } else {
        openedProgrammatically = openWhatsAppSafely(waUrl);
      }
      setPreparedSubmission({ mode: 'transfer', bookingId, waUrl, waWebUrl, openedProgrammatically, persistenceWarning: null, confirmed: true });
    } catch (error) {
      whatsappTab?.close();
      console.error('Booking could not be saved; WhatsApp was not opened:', error);
      const userMessage = error instanceof Error && /[\u0600-\u06FF]/.test(error.message)
        ? error.message
        : 'تعذر تسجيل طلبك الآن بسبب مشكلة في الاتصال. لم يتم فتح واتساب حتى لا تفقد طلبك. حاول مرة أخرى.';
      window.alert(userMessage);
    } finally { releaseSubmissionLock(); }
  };

  const handleSubmitDailyRental = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || submissionLockRef.current) return;
    if (!consentAccepted) {
      setConsentError('يرجى الموافقة على معالجة بيانات الحجز وسياسة الخصوصية للمتابعة.');
      return;
    }
    setConsentError(null);
    const today = getLocalDateInputValue();
    const nextErr: Record<string, string> = {};
    if (!dailyUsageDate.trim()) nextErr.dailyUsageDate = 'حدد تاريخ الاستخدام.';
    else if (dailyUsageDate.trim() < today) nextErr.dailyUsageDate = 'تاريخ الاستخدام لا يمكن أن يكون في الماضي.';
    if (!dailyStartTime.trim()) nextErr.dailyStartTime = 'حدد وقت البدء.';
    if (!dailyName.trim()) nextErr.dailyName = 'أدخل الاسم بالكامل.';
    else if (dailyName.trim().length > 120) nextErr.dailyName = 'الاسم يجب ألا يتجاوز 120 حرفًا.';
    if (!isValidPhoneInput(dailyPhone)) nextErr.dailyPhone = 'أدخل رقم هاتف صحيحًا.';
    if (Object.keys(nextErr).length) { setDailyErrors(nextErr); return; }
    setDailyErrors({});
    submissionLockRef.current = true;
    setIsSubmitting(true);
    const bookingId = getStableSubmissionBookingId();
    const whatsappTab = window.open('about:blank', '_blank');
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
      let openedProgrammatically = false;
      if (whatsappTab && !whatsappTab.closed) {
        whatsappTab.opener = null;
        whatsappTab.location.href = waUrl;
        openedProgrammatically = true;
      } else {
        openedProgrammatically = openWhatsAppSafely(waUrl);
      }
      setPreparedSubmission({ mode: 'daily_rental', bookingId, waUrl, waWebUrl, openedProgrammatically, persistenceWarning: null, confirmed: true });
    } catch (error) {
      whatsappTab?.close();
      console.error('Daily rental booking could not be saved; WhatsApp was not opened:', error);
      const userMessage = error instanceof Error && /[\u0600-\u06FF]/.test(error.message)
        ? error.message
        : 'تعذر تسجيل طلبك الآن بسبب مشكلة في الاتصال. لم يتم فتح واتساب حتى لا تفقد طلبك. حاول مرة أخرى.';
      window.alert(userMessage);
    } finally { releaseSubmissionLock(); }
  };

  const stepMeta: Array<{ num: WizardStep; shortLabel: string }> = [
    { num: 1, shortLabel: 'تفاصيل الرحلة' },
    { num: 2, shortLabel: 'الركاب والسيارة' },
    { num: 3, shortLabel: 'البيانات والمراجعة' },
  ];

  const effectiveCategory =
    pricingSummary.countsConfirmed && pricingSummary.outboundCapacity
      ? pricingSummary.outboundCapacity.effectiveCategory
      : null;
  const effectiveCategoryMeta = effectiveCategory ? SERVICE_CATEGORIES[effectiveCategory] : null;
  const allowedCategories =
    pricingSummary.countsConfirmed && pricingSummary.outboundCapacity
      ? pricingSummary.outboundCapacity.allowedCategories
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-[#171717]/85 backdrop-blur-md overflow-y-auto"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      tabIndex={-1}
      dir="rtl"
    >
      <div className="aw-booking-metal-shell aw-premium-booking-shell relative w-full max-w-4xl h-[94dvh] max-h-[94dvh] flex flex-col bg-[#242424] border-t sm:border border-[#C9A96B]/30 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden sm:my-3 text-right text-[#F6F5F1]">

        {/* Header */}
        <div className="aw-premium-booking-header flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5 bg-[#101010] border-b border-[#C9A96B]/20 gap-3">
          <div className="min-w-0 flex items-center gap-3 sm:gap-4">
            <div className="aw-booking-brand-mark hidden sm:flex shrink-0 items-center justify-center" aria-hidden="true">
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
                تجربة حجز واضحة · تفاصيل دقيقة · سعر قبل الإرسال
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الحجز"
            className="text-[#9A9A96] hover:text-white bg-[#242424] w-11 h-11 rounded-xl flex items-center justify-center transition-colors shrink-0 border border-[#C9A96B]/20"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="aw-premium-booking-scroll flex-1 min-h-0 p-4 sm:p-8 space-y-6 overflow-y-auto overscroll-contain scroll-pt-4" ref={bookingScrollRef}>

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
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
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
              onClick={() => {
                setBookingMode('daily_rental');
                setPreparedSubmission(null);
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
                bookingMode === 'daily_rental'
                  ? 'bg-[#C9A96B] text-[#101010] font-bold'
                  : 'text-[#9A9A96] hover:text-white'
              }`}
            >
              التأجير اليومي بالإسكندرية
            </button>
          </div>

          {/* Prepared / Open-Failure Submission Banner (zero WhatsApp branding, never clears data) */}
          {preparedSubmission && (
            <div
              role="status"
              aria-live="polite"
              className={`bg-[#101010] border rounded-2xl p-4 sm:p-5 space-y-4 ${
                preparedSubmission.openedProgrammatically && !preparedSubmission.persistenceWarning
                  ? 'border-[#C9A96B]/60'
                  : 'border-amber-400/70'
              }`}
            >
              <div className="flex items-start gap-3">
                {preparedSubmission.openedProgrammatically && !preparedSubmission.persistenceWarning ? (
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

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                <a
                  href={preparedSubmission.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>
                    {preparedSubmission.openedProgrammatically
                      ? 'فتح رابط الإرسال'
                      : 'إعادة المحاولة'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                <a
                  href={preparedSubmission.waWebUrl}
                  target="_blank"
                  rel="noopener noreferrer"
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
                          {pkg.priceEgp.toLocaleString('en-US')} جنيه مصري
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="daily-date" className="block font-label text-[#DFC89B] mb-1.5">
                    تاريخ الاستخدام *
                  </label>
                  <div className="relative">
                    <Calendar className="absolute right-3.5 top-3.5 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                    <input
                      id="daily-date"
                      type="date"
                      min={getLocalDateInputValue()}
                      value={dailyUsageDate}
                      onChange={(e) => {
                        resetSubmissionBookingId();
                        setDailyUsageDate(e.target.value);
                        setDailyErrors((p) => ({ ...p, dailyUsageDate: '' }));
                      }}
                      className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:border-[#C9A96B] focus:outline-none"
                    />
                  </div>
                  {dailyErrors.dailyUsageDate && (
                    <p role="alert" className="mt-1 text-xs text-red-300">
                      {dailyErrors.dailyUsageDate}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="daily-time" className="block font-label text-[#DFC89B] mb-1.5">
                    وقت البدء *
                  </label>
                  <div className="relative">
                    <Clock className="absolute right-3.5 top-3.5 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                    <input
                      id="daily-time"
                      type="time"
                      value={dailyStartTime}
                      onChange={(e) => {
                        resetSubmissionBookingId();
                        setDailyStartTime(e.target.value);
                        setDailyErrors((p) => ({ ...p, dailyStartTime: '' }));
                      }}
                      className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:border-[#C9A96B] focus:outline-none"
                    />
                  </div>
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
                    <UserIcon className="absolute right-3.5 top-3.5 w-4 h-4 text-[#9A9A96] pointer-events-none" />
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
                    <Phone className="absolute right-3.5 top-3.5 w-4 h-4 text-[#9A9A96] pointer-events-none" />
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

              {/* Privacy & Booking Data Consent — required for daily-rental submissions too */}
              <div className="pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#DFC89B] leading-relaxed select-none">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => {
                      setConsentAccepted(e.target.checked);
                      if (e.target.checked) setConsentError(null);
                    }}
                    className="w-4 h-4 mt-0.5 rounded accent-[#C9A96B] shrink-0"
                  />
                  <span>
                    أوافق على معالجة بيانات الحجز للتواصل وتأكيد الخدمة وفقًا لـ
                        <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="underline underline-offset-2">سياسة الخصوصية</a>
                        و<a href="/company-policy" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="underline underline-offset-2">سياسات الخدمة</a> المعتمدة لدى الوكيل ليموزين.
                  </span>
                </label>
                {consentError && (
                  <p role="alert" className="mt-1.5 text-xs text-red-300">
                    {consentError}
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#C9A96B]/20">
                <a
                  href={OFFICIAL_TEL_HREF}
                  className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#C9A96B]" />
                  <span>اتصال مباشر:</span>
                  <span dir="ltr" className="font-latin tabular-nums">{OFFICIAL_WHATSAPP_NUMBER}</span>
                </a>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm sm:text-base shadow-lg inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>إرسال الحجز</span>
                </button>
              </div>
            </form>
          ) : (
            /* ========================================================= */
            /* 3-STAGE CONVERSION-OPTIMIZED TRIP BOOKING FLOW            */
            /* ========================================================= */
            <form onSubmit={handleSubmitTripBooking} noValidate className="aw-booking-metal-form aw-booking-form aw-booking-transfer-form space-y-7">

              {/* Simple 3-Stage Progress Indicator */}
              <div className="aw-booking-progress space-y-3">
                <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="مراحل الحجز">
                  {stepMeta.map((item) => {
                    const isCurrent = step === item.num;
                    const isCompleted = step > item.num;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => handleGoToStep(item.num)}
                        aria-current={isCurrent ? "step" : undefined}
                        aria-label={`المرحلة ${item.num} من 3: ${item.shortLabel}`}
                        className={`aw-booking-step min-h-[52px] py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all text-center truncate whitespace-nowrap ${
                          isCurrent
                            ? 'bg-[#C9A96B] text-[#101010] border-[#C9A96B] font-bold'
                            : isCompleted
                              ? 'bg-[#101010] text-[#C9A96B] border-[#C9A96B]/50 hover:border-[#C9A96B]'
                              : 'bg-[#101010]/60 text-[#9A9A96] border-[#C9A96B]/20 hover:text-white'
                        }`}
                      >
                        <span className="aw-step-index" aria-hidden="true">
                          {isCompleted ? <Check className="w-3.5 h-3.5" /> : String(item.num).padStart(2, '0')}
                        </span>
                        <span className="aw-step-label">{item.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="w-full h-1.5 bg-[#101010] rounded-full overflow-hidden" role="progressbar" aria-label="تقدم الحجز" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-valuetext={`المرحلة ${step} من 3`}>
                  <div
                    className="h-full bg-[#C9A96B] transition-all duration-200 ease-out"
                    style={{ width: `${(step / 3) * 100}%` }}
                  />
                </div>
              </div>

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
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      <span>{formData.tripDate ? formatReadableDate(formData.tripDate) : 'التاريخ غير محدد'}</span>
                      {formData.tripTime && <><span className="aw-journey-schedule-divider" /><Clock className="w-4 h-4" aria-hidden="true" /><span>{formatReadableTime(formData.tripTime)}</span></>}
                    </div>
                  )}
                </section>
              )}

              {/* ===================================================== */}
              {/* STAGE 1 — TRIP DETAILS (+ SMART RETURN QUESTION)      */}
              {/* ===================================================== */}
              {step === 1 && (
                <div className="aw-booking-stage aw-booking-stage-route space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0"><h3 className="font-subheading text-white">تفاصيل الرحلة</h3><p className="aw-booking-stage-intro">ابدأ بمسار الرحلة وموعدها؛ وسنرتّب لك بقية التفاصيل خطوة بخطوة.</p></div>
                    <button
                      type="button"
                      onClick={handleSwapRoute}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#101010] border border-[#C9A96B]/30 text-xs font-medium text-[#C9A96B] hover:border-[#C9A96B] whitespace-nowrap"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>عكس الاتجاه</span>
                    </button>
                  </div>

                  {/* 4 Service Types */}
                  <div>
                    <label className="block font-label text-[#DFC89B] mb-2">
                      نوع الخدمة *
                    </label>
                    <div className="grid grid-cols-2 gap-2 aw-trip-type-grid">
                      {TRIP_TYPE_OPTIONS.map((typeOption) => {
                        const active = formData.tripType === typeOption;
                        return (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() => updateField('tripType', typeOption as TripTypeOption)}
                            className={`aw-trip-type-option min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors text-center whitespace-nowrap truncate ${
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
                  </div>

                  {/* Origin & Destination */}
                  <div className="aw-booking-route-fields grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-pickup" className="block font-label text-[#DFC89B] mb-1.5">
                        نقطة التحرك *
                      </label>
                      <div className="relative">
                        <MapPin className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <PlaceAutocomplete
                          id="bk-pickup"
                          autoFocus={!formData.pickupLocation.trim()}
                          value={formData.pickupLocation}
                          resolvedCity={formData.pickupCity}
                          searchContextCity={!isAirportLocation(formData.dropoffLocation) ? formData.dropoffCity : ''}
                          excludeAirports={isAirportLocation(formData.dropoffLocation)}
                          onChange={(value) => { handleEndpointChange('pickupLocation', value); updateField('pickupCity', ''); }}
                          onCityChange={(city) => updateField('pickupCity', city)}
                          onPlaceSelected={(place) => { updateField('pickupLatitude', place.latitude); updateField('pickupLongitude', place.longitude); }}
                          onKeyDown={(event) => handleRequiredFieldEnter(event, 'pickupLocation')}
                          onBlur={() => advanceToNextRequiredField('pickupLocation')}
                          pricingRules={pricingRules}
                          placeholder="ابحث عن نقطة التحرك أو اكتب العنوان"
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                            errors.pickupLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      <details className="aw-booking-quick-locations mt-2">
                        <summary>اختيار وجهة شائعة</summary>
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {QUICK_LOCATIONS.filter((loc) => !(isAirportLocation(formData.dropoffLocation) && isAirportLocation(loc))).map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              onClick={() => { handleEndpointChange('pickupLocation', loc); updateField('pickupCity', getQuickLocationCity(loc)); }}
                              className="text-xs px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#101010] border border-[#C9A96B]/20 text-[#DFC89B] hover:text-white hover:border-[#C9A96B]/50 transition-colors whitespace-nowrap"
                            >
                              {loc}
                            </button>
                          ))}
                        </div>
                      </details>
                      {errors.pickupLocation && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.pickupLocation}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="bk-dropoff" className="block font-label text-[#DFC89B] mb-1.5">
                        الوجهة *
                      </label>
                      <div className="relative">
                        <MapPin className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <PlaceAutocomplete
                          id="bk-dropoff"
                          autoFocus={Boolean(formData.pickupLocation.trim()) && !formData.dropoffLocation.trim()}
                          value={formData.dropoffLocation}
                          resolvedCity={formData.dropoffCity}
                          searchContextCity={formData.pickupCity}
                          excludeAirports={isAirportLocation(formData.pickupLocation)}
                          onChange={(value) => { handleEndpointChange('dropoffLocation', value); updateField('dropoffCity', ''); }}
                          onCityChange={(city) => updateField('dropoffCity', city)}
                          onPlaceSelected={(place) => { updateField('dropoffLatitude', place.latitude); updateField('dropoffLongitude', place.longitude); }}
                          onKeyDown={(event) => handleRequiredFieldEnter(event, 'dropoffLocation')}
                          onBlur={() => advanceToNextRequiredField('dropoffLocation')}
                          pricingRules={pricingRules}
                          placeholder="ابحث عن الوجهة أو اكتب العنوان"
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                            errors.dropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      <details className="aw-booking-quick-locations mt-2">
                        <summary>اختيار وجهة شائعة</summary>
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {QUICK_LOCATIONS.filter((loc) => !(isAirportLocation(formData.pickupLocation) && isAirportLocation(loc))).map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              onClick={() => { handleEndpointChange('dropoffLocation', loc); updateField('dropoffCity', getQuickLocationCity(loc)); }}
                              className="text-xs px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#101010] border border-[#C9A96B]/20 text-[#DFC89B] hover:text-white hover:border-[#C9A96B]/50 transition-colors whitespace-nowrap"
                            >
                              {loc}
                            </button>
                          ))}
                        </div>
                      </details>
                      {errors.dropoffLocation && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.dropoffLocation}
                        </p>
                      )}
                    </div>
                  </div>

                  <section className="bg-[#101010]/80 border border-[#C9A96B]/25 rounded-2xl p-4 space-y-3" aria-labelledby="bk-stops-heading">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h4 id="bk-stops-heading" className="text-sm font-bold text-white">محطات إضافية على المسار</h4>
                        <p className="text-xs text-[#9A9A96]">أضف حتى 3 محطات بالترتيب إذا كانت الرحلة تشمل أكثر من وجهة.</p>
                      </div>
                      <button
                        type="button"
                        disabled={formData.additionalStops.length >= 3}
                        onClick={() => updateField('additionalStops', [...formData.additionalStops, ''])}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-[#C9A96B]/35 text-xs font-bold text-[#DFC89B] hover:border-[#C9A96B] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        إضافة محطة
                      </button>
                    </div>
                    {formData.additionalStops.map((stop, index) => (
                      <div key={index} className="flex items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <label htmlFor={`bk-stop-${index}`} className="block text-xs text-[#DFC89B] mb-1">المحطة {index + 1}</label>
                          <PlaceAutocomplete
                            id={`bk-stop-${index}`}
                            value={stop}
                            searchContextCity={formData.pickupCity}
                            onChange={(value) => {
                              const nextStops = [...formData.additionalStops];
                              nextStops[index] = value;
                              updateField('additionalStops', nextStops);
                            }}
                            pricingRules={pricingRules}
                            placeholder="ابحث عن المحطة أو اكتب العنوان"
                            className="w-full min-h-[46px] bg-[#242424] border border-[#C9A96B]/25 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={`حذف المحطة ${index + 1}`}
                          onClick={() => updateField('additionalStops', formData.additionalStops.filter((_, stopIndex) => stopIndex !== index))}
                          className="mt-6 w-10 h-10 rounded-xl border border-white/10 text-[#B7B7B7] hover:text-red-300 hover:border-red-400/40 flex items-center justify-center shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    {formData.additionalStops.some((stop) => stop.trim()) && (
                      <p className="text-xs text-amber-200 leading-relaxed">
                        الرحلات متعددة المحطات تحتاج مراجعة سعرية قبل اعتماد السعر النهائي؛ لن يُعرض سعر الرحلة المباشرة باعتباره سعرًا مؤكدًا للمسار المعدّل.
                      </p>
                    )}
                  </section>

                  {/* Date & Time */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-date" className="block font-label text-[#DFC89B] mb-1.5">
                        تاريخ الرحلة *
                      </label>
                      <div className="relative">
                        <Calendar className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-date"
                          autoFocus={!formData.tripDate}
                          type="date"
                          required
                          min={getLocalDateInputValue()}
                          value={formData.tripDate}
                          onChange={(e) => updateField('tripDate', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'tripDate')}
                          onBlur={() => advanceToNextRequiredField('tripDate')}
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:outline-none ${
                            errors.tripDate
                              ? 'border-red-400'
                              : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      {errors.tripDate && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.tripDate}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="bk-time" className="block font-label text-[#DFC89B] mb-1.5">
                        وقت الرحلة *
                      </label>
                      <div className="relative">
                        <Clock className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-time"
                          autoFocus={Boolean(formData.tripDate) && !formData.tripTime}
                          type="time"
                          required
                          value={formData.tripTime}
                          onChange={(e) => updateField('tripTime', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'tripTime')}
                          onBlur={() => advanceToNextRequiredField('tripTime')}
                          className={`w-full min-h-[48px] bg-[#101010] border rounded-xl pr-10 pl-4 py-2.5 text-sm text-white focus:outline-none ${
                            errors.tripTime
                              ? 'border-red-400'
                              : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
                          }`}
                        />
                      </div>
                      {errors.tripTime && (
                        <p role="alert" className="mt-1.5 text-xs text-red-300">
                          {errors.tripTime}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Flight Fields: Shown ONLY when service is Airport Pickup */}
                  {formData.tripType === 'استقبال من المطار' && (
                    <div className="bg-[#101010]/80 border border-[#C9A96B]/25 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center gap-2 font-label text-[#DFC89B]">
                        <Plane className="w-4 h-4 text-[#C9A96B] shrink-0" />
                        <span>بيانات الرحلة الجوية (اختياري)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor="bk-airline" className="block text-xs text-[#9A9A96] mb-1">
                            شركة الطيران
                          </label>
                          <input
                            id="bk-airline"
                            type="text"
                            placeholder="مثال: مصر للطيران"
                            value={formData.airline}
                            onChange={(e) => updateField('airline', e.target.value)}
                            className="w-full min-h-[46px] bg-[#242424] border border-[#C9A96B]/25 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="bk-flight" className="block text-xs text-[#9A9A96] mb-1">
                            رقم الرحلة الجوية
                          </label>
                          <input
                            id="bk-flight"
                            type="text"
                            dir="ltr"
                            placeholder="MS 612"
                            value={formData.flightNumber}
                            onChange={(e) => updateField('flightNumber', e.target.value)}
                            className="w-full min-h-[46px] bg-[#242424] border border-[#C9A96B]/25 rounded-xl px-3.5 py-2 text-sm text-white text-left placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="bk-actual-arrival" className="block text-xs text-[#9A9A96] mb-1">
                            موعد الوصول الفعلي
                          </label>
                          <input
                            id="bk-actual-arrival"
                            type="time"
                            value={formData.actualArrivalTime}
                            onChange={(e) => updateField('actualArrivalTime', e.target.value)}
                            className="w-full min-h-[46px] bg-[#242424] border border-[#C9A96B]/25 rounded-xl px-3.5 py-2 text-sm text-white focus:border-[#C9A96B] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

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
                    <div className="bg-[#101010]/85 border border-[#C9A96B]/25 rounded-2xl p-4 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="font-subheading text-white">هل توجد رحلة عودة؟</p>
                        <div className="grid grid-cols-2 gap-2 shrink-0 min-w-[170px]">
                          <button
                            id="bk-return-no"
                            type="button"
                            onClick={() => {
                              updateField('hasReturnTrip', false);
                              setErrors((prev) => {
                                const next = { ...prev };
                                delete next.returnDate;
                                delete next.returnTime;
                                delete next.returnPickupLocation;
                                delete next.returnDropoffLocation;
                                return next;
                              });
                              window.setTimeout(() => {
                                focusField(formData.passengersFromQuickBar ? 'bk-luggage' : 'bk-passengers', 2);
                              }, 0);
                            }}
                            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap ${
                              !formData.hasReturnTrip
                                ? 'bg-[#C9A96B] text-[#101010] border-[#C9A96B] font-bold'
                                : 'bg-[#242424] text-[#F6F5F1] border-[#C9A96B]/25 hover:border-[#C9A96B]/60'
                            }`}
                          >
                            لا
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateField('hasReturnTrip', true);
                              window.setTimeout(() => focusField('bk-return-date', 1), 60);
                            }}
                            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap ${
                              formData.hasReturnTrip
                                ? 'bg-[#C9A96B] text-[#101010] border-[#C9A96B] font-bold'
                                : 'bg-[#242424] text-[#F6F5F1] border-[#C9A96B]/25 hover:border-[#C9A96B]/60'
                            }`}
                          >
                            نعم
                          </button>
                        </div>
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
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              <span>عكس مسار الذهاب</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label htmlFor="bk-return-date" className="block font-label text-[#DFC89B] mb-1">
                                تاريخ العودة *
                              </label>
                              <input
                                id="bk-return-date"
                                autoFocus={!formData.returnDate}
                                type="date"
                                min={formData.tripDate || getLocalDateInputValue()}
                                value={formData.returnDate}
                                onChange={(e) => updateField('returnDate', e.target.value)}
                                onKeyDown={(e) => handleRequiredFieldEnter(e, 'returnDate')}
                                onBlur={() => advanceToNextRequiredField('returnDate')}
                                className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none ${
                                  errors.returnDate ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                }`}
                              />
                              {errors.returnDate && (
                                <p role="alert" className="mt-1 text-xs text-red-300">
                                  {errors.returnDate}
                                </p>
                              )}
                            </div>

                            <div>
                              <label htmlFor="bk-return-time" className="block font-label text-[#DFC89B] mb-1">
                                وقت العودة *
                              </label>
                              <input
                                id="bk-return-time"
                                autoFocus={Boolean(formData.returnDate) && !formData.returnTime}
                                type="time"
                                value={formData.returnTime}
                                onChange={(e) => updateField('returnTime', e.target.value)}
                                onKeyDown={(e) => handleRequiredFieldEnter(e, 'returnTime')}
                                onBlur={() => advanceToNextRequiredField('returnTime')}
                                className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none ${
                                  errors.returnTime ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                }`}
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
                              <PlaceAutocomplete
                                id="bk-return-pickup"
                                value={formData.returnPickupLocation}
                                resolvedCity={formData.returnPickupCity}
                                searchContextCity={!isAirportLocation(formData.returnDropoffLocation) ? formData.returnDropoffCity : ''}
                                excludeAirports={isAirportLocation(formData.returnDropoffLocation)}
                                onChange={(value) => { handleEndpointChange('returnPickupLocation', value); updateField('returnPickupCity', ''); }}
                                onCityChange={(city) => updateField('returnPickupCity', city)}
                                onPlaceSelected={(place) => { updateField('returnPickupLatitude', place.latitude); updateField('returnPickupLongitude', place.longitude); }}
                                onKeyDown={(event) => handleRequiredFieldEnter(event, 'returnPickupLocation')}
                                onBlur={() => advanceToNextRequiredField('returnPickupLocation')}
                                pricingRules={pricingRules}
                                placeholder="ابحث عن نقطة التحرك للعودة"
                                className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                                  errors.returnPickupLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                }`}
                              />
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
                              <PlaceAutocomplete
                                id="bk-return-dropoff"
                                value={formData.returnDropoffLocation}
                                resolvedCity={formData.returnDropoffCity}
                                searchContextCity={formData.returnPickupCity}
                                excludeAirports={isAirportLocation(formData.returnPickupLocation)}
                                onChange={(value) => { handleEndpointChange('returnDropoffLocation', value); updateField('returnDropoffCity', ''); }}
                                onCityChange={(city) => updateField('returnDropoffCity', city)}
                                onPlaceSelected={(place) => { updateField('returnDropoffLatitude', place.latitude); updateField('returnDropoffLongitude', place.longitude); }}
                                onKeyDown={(event) => handleRequiredFieldEnter(event, 'returnDropoffLocation')}
                                onBlur={() => advanceToNextRequiredField('returnDropoffLocation')}
                                pricingRules={pricingRules}
                                placeholder="ابحث عن وجهة العودة"
                                className={`w-full min-h-[48px] bg-[#242424] border rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
                                  errors.returnDropoffLocation ? 'border-red-400' : 'border-[#C9A96B]/25 focus:border-[#C9A96B]'
                                }`}
                              />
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

                  <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 flex justify-end border-t border-[#C9A96B]/15 bg-[#171717]/95 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
                    >
                      <span>متابعة إلى الركاب والسيارة</span>
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

              {/* ===================================================== */}
              {/* STAGE 2 — PASSENGERS, LUGGAGE & AUTO VEHICLE/PRICE    */}
              {/* ===================================================== */}
              {step === 2 && (
                <div className="aw-booking-stage aw-booking-stage-capacity space-y-6">
                  <div className="space-y-1">
                    <h3 className="font-subheading text-white">
                      {formData.passengersFromQuickBar
                        ? 'الحقائب والسيارة المناسبة'
                        : 'عدد الركاب والحقائب والسيارة'}
                    </h3>
                    <p className="font-sub text-[#9A9A96]">
                      {formData.passengersFromQuickBar
                        ? 'تم حفظ عدد الركاب؛ حدد عدد الحقائب ليتم اختيار السيارة المناسبة وحساب السعر تلقائيًا.'
                        : 'حدد عدد الركاب وعدد الحقائب ليتم اختيار السيارة المناسبة وحساب السعر تلقائيًا.'}
                    </p>
                  </div>

                  {/* Single-Entry Rule: Read-only summary if entered on Homepage QuickBookingBar, otherwise show interactive counter once */}
                  <div className={`grid grid-cols-1 ${formData.passengersFromQuickBar ? '' : 'sm:grid-cols-2'} gap-4`}>
                    {formData.passengersFromQuickBar ? (
                      <div className="bg-[#101010] border border-[#C9A96B]/25 rounded-2xl p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Users className="w-4 h-4 text-[#C9A96B] shrink-0" />
                          <div>
                            <span className="font-label text-[#DFC89B] block">عدد الركاب</span>
                            <span className="text-base font-bold text-white tabular-nums">
                              {`${Number(formData.passengersCount)} ${
                                Number(formData.passengersCount) === 1 ? 'راكب' : 'ركاب'
                              }`}
                            </span>
                          </div>
                        </div>
                        {onEditPassengersAtEntry && (
                          <button
                            type="button"
                            onClick={() => onEditPassengersAtEntry(2)}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#242424] border border-[#C9A96B]/30 text-xs font-medium text-[#C9A96B] hover:border-[#C9A96B] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      /* Passengers Counter — First & Only input location when opened directly */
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
                            <Users className="absolute right-3 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                            <input
                              id="bk-passengers"
                              autoFocus={!formData.passengersFromQuickBar && !formData.passengersCount}
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder="—"
                              aria-required="true"
                              value={formData.passengersCount}
                              onChange={(e) => updateField('passengersCount', e.target.value)}
                              onKeyDown={(e) => handleRequiredFieldEnter(e, 'passengersCount')}
                              onBlur={() => advanceToNextRequiredField('passengersCount')}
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
                    )}

                    {/* Luggage Counter (allows 0, rejects negative & decimals) */}
                    <div className="bg-[#101010] border border-[#C9A96B]/25 rounded-2xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="bk-luggage" className="block font-label text-[#DFC89B]">
                          عدد الحقائب *
                        </label>
                        {formData.luggageCount === '' && (
                          <button
                            type="button"
                            onClick={() => updateField('luggageCount', '0')}
                            className="text-xs text-[#C9A96B] hover:text-[#DFC89B] whitespace-nowrap"
                          >
                            بدون حقائب (0)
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
                          <Briefcase className="absolute right-3 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                          <input
                            id="bk-luggage"
                            autoFocus={Boolean(formData.passengersCount) && !formData.luggageCount || (formData.passengersFromQuickBar && !formData.luggageCount)}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="—"
                            aria-required="true"
                            value={formData.luggageCount}
                            onChange={(e) => updateField('luggageCount', e.target.value)}
                            onKeyDown={(e) => handleRequiredFieldEnter(e, 'luggageCount')}
                            onBlur={() => advanceToNextRequiredField('luggageCount')}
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
                        {formData.passengersFromQuickBar
                          ? 'حدد عدد الحقائب أولًا لعرض فئات الخدمة المناسبة والسعر المعتمد.'
                          : 'حدد عدد الركاب وعدد الحقائب أولًا لعرض فئات الخدمة المناسبة والسعر المعتمد.'}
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
                          <label className="font-label text-[#DFC89B] flex items-center gap-1.5">
                            <Car className="w-4 h-4 text-[#C9A96B]" />
                            <span>فئات الخدمة المناسبة لرحلتك</span>
                          </label>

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
                                  onClick={() => updateField('serviceCategory', catKey)}
                                  className={`aw-service-tier-card text-right rounded-2xl p-4 border transition-all flex flex-col justify-between gap-2.5 ${
                                    isSelected
                                      ? 'bg-[#101010] border-[#C9A96B] ring-1 ring-[#C9A96B]/60'
                                      : 'bg-[#101010]/75 border-[#C9A96B]/25 hover:border-[#C9A96B]/60'
                                  }`}
                                >
                                  <div className="space-y-1.5 w-full">
                                    <div className="flex items-center justify-between gap-2 w-full">
                                      <div>
                                        <p className="text-sm font-bold text-white">{meta.titleAr}</p>
                                        <span dir="ltr" className="font-latin text-xs text-[#C9A96B]">
                                          {meta.titleEn}
                                        </span>
                                      </div>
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
                                    <p className="text-[11px] text-[#DFC89B] leading-relaxed">
                                      {meta.descriptionAr}
                                    </p>
                                  </div>

                                  <div className="pt-2 border-t border-[#C9A96B]/15 w-full flex items-center justify-between text-xs">
                                    <span className="text-[#9A9A96]">سعر الذهاب:</span>
                                    <span className="font-bold text-[#C9A96B] tabular-nums">
                                      {catQuote !== null
                                        ? `${catQuote.toLocaleString('en-US')} ج.م`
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
                                      <span dir="ltr" className="block text-[11px] text-[#C9A96B]">{categoryMeta.titleEn}</span>
                                      <span className="block mt-1 text-[11px] text-[#9A9A96]">
                                        {returnCategoryPrice !== null
                                          ? `سعر العودة: ${returnCategoryPrice.toLocaleString('en-US')} ج.م`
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
                                alt={`${effectiveCategoryMeta?.titleEn || pricingSummary.outboundAllocation.representativeModelNameEn} (${pricingSummary.outboundAllocation.representativeColorAr})`}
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
                              <p className="text-xs text-[#9A9A96] leading-relaxed">
                                {VEHICLE_ALLOCATION_DISCLAIMER_AR}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Live Prominent Price Box */}
                      <div className="bg-[#101010] border border-[#C9A96B]/45 rounded-2xl p-4 space-y-2 text-sm">
                        {formData.additionalStops.some((stop) => stop.trim()) && (
                          <p className="text-xs text-amber-200 leading-relaxed">
                            تم تسجيل محطات إضافية؛ سعر الذهاب سيُحدد بعد مراجعة المسار الكامل.
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#DFC89B]">سعر الذهاب:</span>
                          <span className="font-bold text-white tabular-nums">
                            {pricingSummary.outboundPriceEgp !== null
                              ? `${pricingSummary.outboundPriceEgp.toLocaleString('en-US')} جنيه مصري`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                        {formData.hasReturnTrip && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#DFC89B]">سعر العودة:</span>
                            <span className="font-bold text-white tabular-nums">
                              {pricingSummary.returnPriceEgp !== null
                                ? `${pricingSummary.returnPriceEgp.toLocaleString('en-US')} جنيه مصري`
                                : QUOTE_REVIEW_MESSAGE_AR}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C9A96B]/20">
                          <span className="font-semibold text-[#DFC89B]">الإجمالي:</span>
                          <span className="text-base sm:text-lg font-bold text-[#C9A96B] tabular-nums">
                            {pricingSummary.totalPriceEgp !== null
                              ? `${pricingSummary.totalPriceEgp.toLocaleString('en-US')} جنيه مصري`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#C9A96B]/15 bg-[#171717]/95 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#101010] border border-[#C9A96B]/25 text-sm text-[#9A9A96] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>السابق</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
                    >
                      <span>متابعة إلى بيانات العميل</span>
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}

              {/* ===================================================== */}
              {/* STAGE 3 — CUSTOMER DETAILS, SUMMARY & SEND            */}
              {/* ===================================================== */}
              {step === 3 && (
                <div className="aw-booking-stage aw-booking-stage-review space-y-6">
                  <div className="space-y-1">
                    <h3 className="font-subheading text-white">بيانات العميل ومراجعة الطلب</h3>
                    <p className="font-sub text-[#9A9A96]">
                      أدخل بيانات التواصل ثم راجع تفاصيل رحلتك والسعر وأرسل الحجز مباشرة.
                    </p>
                  </div>

                  {/* Customer Info Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="bk-fullname" className="block font-label text-[#DFC89B] mb-1.5">
                        الاسم بالكامل *
                      </label>
                      <div className="relative">
                        <UserIcon className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-fullname"
                          name="name"
                          autoFocus={!formData.fullName.trim()}
                          type="text"
                          required
                          autoComplete="name"
                          enterKeyHint="next"
                          placeholder="الاسم الثلاثي"
                          value={formData.fullName}
                          onChange={(e) => updateField('fullName', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'fullName')}
                          onBlur={() => advanceToNextRequiredField('fullName')}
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
                        <Phone className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                        <input
                          id="bk-phone"
                          name="tel"
                          autoFocus={Boolean(formData.fullName.trim()) && !formData.phone.trim()}
                          type="tel"
                          dir="ltr"
                          required
                          autoComplete="tel"
                          enterKeyHint="send"
                          placeholder="+20 100 000 0000"
                          value={formData.phone}
                          onChange={(e) => updateField('phone', e.target.value)}
                          onKeyDown={(e) => handleRequiredFieldEnter(e, 'phone')}
                          onBlur={() => advanceToNextRequiredField('phone')}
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

                    <div className="sm:col-span-2 aw-company-booking-card">
                      <label className="aw-company-booking-toggle">
                        <input
                          type="checkbox"
                          checked={formData.isCompanyBooking}
                          onChange={(event) => {
                            updateField('isCompanyBooking', event.target.checked);
                            if (!event.target.checked) updateField('companyName', '');
                          }}
                          className="w-4 h-4 rounded accent-[#C9A96B] shrink-0"
                        />
                        <span>
                          <strong>الحجز لصالح شركة أو جهة عمل</strong>
                          <small>تفعيل الاختيار يضيف اسم الجهة إلى تفاصيل الطلب</small>
                        </span>
                      </label>
                      {formData.isCompanyBooking && (
                        <div className="relative mt-3">
                          <Building2 className="absolute right-3.5 top-4 w-4 h-4 text-[#C9A96B] pointer-events-none" />
                          <input
                            id="bk-company"
                            type="text"
                            autoComplete="organization"
                            placeholder="اسم الشركة أو جهة العمل"
                            value={formData.companyName}
                            onChange={(event) => updateField('companyName', event.target.value)}
                            className="w-full min-h-[48px] bg-[#101010] border border-[#C9A96B]/30 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="bk-notes" className="block font-label text-[#DFC89B] mb-1.5">
                        ملاحظات إضافية (اختياري)
                      </label>
                      <textarea
                        id="bk-notes"
                        rows={2}
                        placeholder="أي تفاصيل خاصة مثل مقعد أطفال، نقطة انتظار محددة، إلخ..."
                        value={formData.notes}
                        onChange={(e) => updateField('notes', e.target.value)}
                        className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl p-3 text-sm text-white placeholder:text-[#9A9A96]/60 focus:border-[#C9A96B] focus:outline-none resize-none"
                      />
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
                          onClick={() => setStep(1)}
                          className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل الرحلة</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#DFC89B] font-medium">{formData.tripType}</span>
                        <span className="text-white tabular-nums">
                          {formatReadableDate(formData.tripDate)} · {formatReadableTime(formData.tripTime)}
                        </span>
                      </div>

                      <p className="text-white">
                        {formData.pickupLocation} <span className="text-[#C9A96B] mx-1">←</span>{' '}
                        {formData.dropoffLocation}
                      </p>
                      {formData.additionalStops.some((stop) => stop.trim()) && (
                        <p className="text-xs text-[#DFC89B] leading-relaxed">
                          المحطات الإضافية: {formData.additionalStops.filter((stop) => stop.trim()).join(' ← ')}
                        </p>
                      )}

                      {formData.tripType === 'استقبال من المطار' &&
                        (formData.airline.trim() ||
                          formData.flightNumber.trim() ||
                          formData.actualArrivalTime.trim()) && (
                          <p className="text-xs text-[#DFC89B]">
                            {[
                              formData.airline.trim() ? `الطيران: ${formData.airline.trim()}` : '',
                              formData.flightNumber.trim()
                                ? `الرحلة: ${formData.flightNumber.trim()}`
                                : '',
                              formData.actualArrivalTime.trim()
                                ? `الوصول الفعلي: ${formatReadableTime(formData.actualArrivalTime)}`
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
                              {formatReadableDate(formData.returnDate)} ·{' '}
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
                          {formData.passengersFromQuickBar && onEditPassengersAtEntry && (
                            <button
                              type="button"
                              onClick={() => onEditPassengersAtEntry(3)}
                              className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>تعديل عدد الركاب</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setStep(2);
                              if (!formData.passengersFromQuickBar) {
                                setTimeout(() => {
                                  document.getElementById('bk-passengers')?.focus();
                                }, 40);
                              }
                            }}
                            className="text-xs text-[#DFC89B] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>
                              {formData.passengersFromQuickBar
                                ? 'تعديل الحقائب والسيارة'
                                : 'تعديل الركاب والسيارة'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-white tabular-nums">
                          {`${pricingSummary.passengersCount ?? '—'} ${
                            pricingSummary.passengersCount === 1 ? 'راكب' : 'ركاب'
                          }`}{' '}
                          · {pricingSummary.luggageCount ?? '—'} حقائب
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
                              alt={`${effectiveCategoryMeta?.titleEn || pricingSummary.outboundAllocation.representativeModelNameEn} (${pricingSummary.outboundAllocation.representativeColorAr})`}
                              width={1000}
                              height={558}
                              loading="eager"
                              decoding="async"
                              className="w-full h-full object-cover object-center"
                            />
                          </div>
                          <p className="text-xs text-[#DFC89B] leading-relaxed">
                            {VEHICLE_ALLOCATION_DISCLAIMER_AR}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Prominent Pricing Box */}
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9A9A96]">سعر الذهاب:</span>
                        <span className="text-white font-semibold tabular-nums">
                          {pricingSummary.outboundPriceEgp !== null
                            ? `${pricingSummary.outboundPriceEgp.toLocaleString('en-US')} جنيه مصري`
                            : QUOTE_REVIEW_MESSAGE_AR}
                        </span>
                      </div>
                      {formData.hasReturnTrip && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#9A9A96]">سعر العودة:</span>
                          <span className="text-white font-semibold tabular-nums">
                            {pricingSummary.returnPriceEgp !== null
                              ? `${pricingSummary.returnPriceEgp.toLocaleString('en-US')} جنيه مصري`
                              : QUOTE_REVIEW_MESSAGE_AR}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C9A96B]/25">
                        <span className="font-subheading text-white">الإجمالي النهائي:</span>
                        <span className="text-lg sm:text-xl font-bold text-[#C9A96B] tabular-nums">
                          {pricingSummary.totalPriceEgp !== null
                            ? `${pricingSummary.totalPriceEgp.toLocaleString('en-US')} جنيه مصري`
                            : QUOTE_REVIEW_MESSAGE_AR}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Privacy & Booking Data Consent */}
                  <div className="pt-1">
                    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#DFC89B] leading-relaxed select-none">
                      <input
                        id="bk-booking-consent"
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => {
                          setConsentAccepted(e.target.checked);
                          if (e.target.checked) setConsentError(null);
                        }}
                        className="w-4 h-4 mt-0.5 rounded accent-[#C9A96B] shrink-0"
                      />
                      <span>
                        أوافق على معالجة بيانات الحجز للتواصل وتأكيد الخدمة وفقًا لـ
                        <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="underline underline-offset-2">سياسة الخصوصية</a>
                        و<a href="/company-policy" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} className="underline underline-offset-2">سياسات الخدمة</a> المعتمدة لدى الوكيل ليموزين.
                      </span>
                    </label>
                    {consentError && (
                      <p role="alert" className="mt-1.5 text-xs text-red-300">
                        {consentError}
                      </p>
                    )}
                  </div>

                  {/* Primary Submit CTA */}
                  <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#C9A96B]/20 bg-[#171717]/95 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#101010] border border-[#C9A96B]/25 text-sm text-[#9A9A96] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>السابق</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full sm:w-auto min-h-[50px] px-8 py-3 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm sm:text-base shadow-lg inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>إرسال الحجز</span>
                    </button>
                  </div>
                </div>
              )}

            </form>
          )}

        </div>
      </div>
    </div>
  );
};
