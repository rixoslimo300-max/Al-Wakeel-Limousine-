import { PricingRule, ServiceCategoryKey } from '../types';
import { evaluateBookingTrip, resolveBookingPricingLocations } from './bookingDecision';
import type { BookingPricingSource, BookingPricingState } from './bookingDecision';
import { VerifiedFleetModel, getVerifiedFleetModelById } from '../data/verifiedFleet';
import { isValidPhoneInput } from './phoneRules';
import { formatReadableTime } from './readableTime';
import { cairoTimeInputValue } from './cairoTime';
import { countLuggageAr, countPassengersAr } from './arabicCounts';
import { COMPANY_SHORT_NAME_AR } from './companyInfo';
import {
  CapacityEvaluationResult,
  SERVICE_CATEGORIES,
  TripQuoteResult,
  VehicleAllocationResult,
  allocateVehicleForTrip,
  getLocalDateInputValue,
  isValidDateInput,
  isValidTimeInput,
  normalizeLocationKey,
  getMinimumBookingNoticeMinutes,
  isAtLeastMinutesFromNow,
  isAtLeastMinutesAfter,
  MINIMUM_RETURN_DEPARTURE_GAP_MINUTES,
  isAirportLocation,
  isAirportToAirportRoute,
  shouldShowAirportFlightFields,
  shouldShowOccasionContext,
} from './bookingEngine';

export {
  COMPANY_WHATSAPP_NUMBER as WHATSAPP_COMPANY_PHONE_DISPLAY,
  COMPANY_WHATSAPP_DIGITS as WHATSAPP_COMPANY_PHONE_DIGITS,
} from './companyContact';
import { COMPANY_WHATSAPP_DIGITS as WHATSAPP_COMPANY_PHONE_DIGITS } from './companyContact';
import { formatEgp } from './currency';
export const WHATSAPP_CLICK_TO_CHAT_BASE = `https://wa.me/${WHATSAPP_COMPANY_PHONE_DIGITS}`;
export const WHATSAPP_WEB_FALLBACK_BASE = `https://web.whatsapp.com/send?phone=${WHATSAPP_COMPANY_PHONE_DIGITS}`;

export const BOOKING_PREPARED_INSTRUCTION_AR =
  'تم تجهيز طلب الحجز. يرجى استكمال الإرسال لإتمام وصول طلبك إلى الشركة. سيتم تأكيد الحجز بعد مراجعة الإدارة.';

export const BOOKING_OPEN_FAILED_INSTRUCTION_AR =
  'تعذر فتح رابط الإرسال. بياناتك ما زالت محفوظة في نموذج الحجز؛ أعد المحاولة أو استخدم رابط الإرسال البديل.';

export const BOOKING_CONSENT_TEXT_AR =
  'أوافق على مشاركة بيانات الحجز مع شركة Al Wakeel Limousine بغرض مراجعة الطلب والتواصل معي بشأن الرحلة.';

export const TRIP_TYPE_OPTIONS = [
  'استقبال من المطار',
  'توصيل إلى المطار',
  'انتقال داخلي',
  'رحلة خاصة أو سياحية',
] as const;

export type TripTypeOption = (typeof TRIP_TYPE_OPTIONS)[number];

export interface WhatsAppBookingFormData {
  // Stage 1 — Trip Details (+ smart conditional Airport & Return)
  tripType: TripTypeOption;
  pickupLocation: string;
  dropoffLocation: string;
  /** Canonical Egyptian city resolved from a selected geocoded place, never guessed from free text. */
  pickupCity?: string;
  dropoffCity?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropoffLatitude?: number;
  dropoffLongitude?: number;
  tripDate: string;
  tripTime: string;
  isSpecialOccasionBooking: boolean;
  occasionType: string;
  occasionDetails: string;
  airline: string;
  flightNumber: string;

  hasReturnTrip: boolean;
  returnDate: string;
  returnTime: string;
  returnPickupLocation: string;
  returnDropoffLocation: string;
  returnPickupCity?: string;
  returnDropoffCity?: string;
  returnPickupLatitude?: number;
  returnPickupLongitude?: number;
  returnDropoffLatitude?: number;
  returnDropoffLongitude?: number;
  returnUseDifferentCategory: boolean;
  returnServiceCategory: ServiceCategoryKey | null;

  // Stage 2 — Passengers, Luggage & Auto Category Allocation (Zero customer model choice)
  passengersCount: string;
  luggageCount: string;
  serviceCategory: ServiceCategoryKey | null;

  // Stage 3 — Customer Information & Review
  fullName: string;
  phone: string;
  consentAccepted?: boolean;
}

export type BookingWizardFormData = WhatsAppBookingFormData;
export type BookingFieldKey = keyof WhatsAppBookingFormData;
export type BookingValidationErrors = Partial<Record<BookingFieldKey, string>>;

function sanitizeText(value: string | undefined | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isTimeAlreadyPassed(dateValue: string, timeValue: string): boolean {
  // Compared in Cairo time, like every other booking-time rule.
  if (dateValue !== getLocalDateInputValue()) return false;
  return timeValue <= cairoTimeInputValue();
}

export function normalizeTripType(raw: string | undefined | null): TripTypeOption {
  const cleaned = sanitizeText(raw);
  if ((TRIP_TYPE_OPTIONS as readonly string[]).includes(cleaned)) {
    return cleaned as TripTypeOption;
  }
  if (cleaned === 'رحلة خاصة' || cleaned === 'رحلة سياحية') {
    return 'رحلة خاصة أو سياحية';
  }
  return 'توصيل إلى المطار';
}

// Kept on this module's surface: the booking form imports the rule from here.
export { isValidPhoneInput } from './phoneRules';

export function parseStrictInt(raw: string): number | null {
  const trimmed = sanitizeText(raw);
  if (!trimmed) return null;
  if (!/^-?\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isInteger(num) ? num : null;
}

/**
 * Return trip question is ONLY revealed after core outbound details are complete & valid.
 */
export function isCoreOutboundTripReady(data: WhatsAppBookingFormData): boolean {
  const pickup = sanitizeText(data.pickupLocation);
  const dropoff = sanitizeText(data.dropoffLocation);
  if (!TRIP_TYPE_OPTIONS.includes(data.tripType)) return false;
  if (!pickup || !dropoff) return false;
  if (normalizeLocationKey(pickup) === normalizeLocationKey(dropoff)) return false;
  if (!sanitizeText(data.tripDate) || !sanitizeText(data.tripTime)) return false;
  return true;
}

export function hasConfirmedPaxAndLuggage(data: WhatsAppBookingFormData): {
  confirmed: boolean;
  passengersCount: number | null;
  luggageCount: number | null;
} {
  const pax = parseStrictInt(data.passengersCount);
  const bags = parseStrictInt(data.luggageCount);
  const validPax = pax !== null && pax >= 1 ? pax : null;
  const validBags = bags !== null && bags >= 0 ? bags : null;
  return {
    confirmed: validPax !== null && validBags !== null,
    passengersCount: validPax,
    luggageCount: validBags,
  };
}

export interface ComputedBookingPricingSummary {
  countsConfirmed: boolean;
  passengersCount: number | null;
  luggageCount: number | null;
  outboundCapacity: CapacityEvaluationResult | null;
  outboundAllocation: VehicleAllocationResult | null;
  outboundRepresentativeVehicle: VerifiedFleetModel | null;
  outboundQuote: TripQuoteResult | null;
  outboundPriceEgp: number | null;
  returnCapacity: CapacityEvaluationResult | null;
  returnAllocation: VehicleAllocationResult | null;
  returnRepresentativeVehicle: VerifiedFleetModel | null;
  returnQuote: TripQuoteResult | null;
  returnPriceEgp: number | null;
  totalPriceEgp: number | null;
  requiresPriceReview: boolean;
  requiresVehicleReview: boolean;
  outboundPricingState: BookingPricingState;
  outboundPricingSource: BookingPricingSource;
  returnPricingState: BookingPricingState;
  returnPricingSource: BookingPricingSource;
}

export function computeBookingPricingSummary(
  data: WhatsAppBookingFormData,
  pricingRules: PricingRule[]
): ComputedBookingPricingSummary {
  const { confirmed, passengersCount, luggageCount } = hasConfirmedPaxAndLuggage(data);

  if (!confirmed || passengersCount === null || luggageCount === null) {
    return {
      countsConfirmed: false,
      passengersCount,
      luggageCount,
      outboundCapacity: null,
      outboundAllocation: null,
      outboundRepresentativeVehicle: null,
      outboundQuote: null,
      outboundPriceEgp: null,
      returnCapacity: null,
      returnAllocation: null,
      returnRepresentativeVehicle: null,
      returnQuote: null,
      returnPriceEgp: null,
      totalPriceEgp: null,
      requiresPriceReview: false,
      requiresVehicleReview: false,
      outboundPricingState: 'not_applicable',
      outboundPricingSource: null,
      returnPricingState: 'not_applicable',
      returnPricingSource: null,
    };
  }

  // Route tariffs are city-to-airport products, not POI-name products.
  const pricingLocations = resolveBookingPricingLocations(data);

  const tripDecision = evaluateBookingTrip({
    hasReturnTrip: data.hasReturnTrip,
    returnCategoryFollowsOutbound: !data.returnUseDifferentCategory,
    outbound: {
      origin: pricingLocations.outboundOrigin,
      destination: pricingLocations.outboundDestination,
      passengersCount,
      luggageCount,
      preferredCategory: data.serviceCategory,
      pricingRules,
    },
    returning: {
      origin: pricingLocations.returnOrigin,
      destination: pricingLocations.returnDestination,
      passengersCount,
      luggageCount,
      preferredCategory: data.returnServiceCategory,
      pricingRules,
    },
  });

  const outboundCapacity = tripDecision.outbound.capacity;
  const outboundAllocation = outboundCapacity.allocation;
  const outboundRepresentativeVehicle = getVerifiedFleetModelById(
    outboundAllocation.representativeVehicleId
  );
  const returnCapacity = tripDecision.returning.capacity;
  const returnAllocation = returnCapacity.allocation;
  const returnRepresentativeVehicle = getVerifiedFleetModelById(
    returnAllocation.representativeVehicleId
  );

  return {
    countsConfirmed: true,
    passengersCount,
    luggageCount,
    outboundCapacity,
    outboundAllocation,
    outboundRepresentativeVehicle,
    outboundQuote: tripDecision.outbound.quote,
    outboundPriceEgp: tripDecision.outbound.priceEgp,
    returnCapacity,
    returnAllocation,
    returnRepresentativeVehicle,
    returnQuote: tripDecision.returning.quote,
    returnPriceEgp: tripDecision.returning.priceEgp,
    totalPriceEgp: tripDecision.totalPriceEgp,
    requiresPriceReview: tripDecision.requiresPriceReview,
    requiresVehicleReview: tripDecision.requiresVehicleReview,
    outboundPricingState: tripDecision.outbound.pricingState,
    outboundPricingSource: tripDecision.outbound.pricingSource,
    returnPricingState: tripDecision.returning.pricingState,
    returnPricingSource: tripDecision.returning.pricingSource,
  };
}

/**
 * Stage 1 Validator — Outbound Trip + Return Trip (if enabled)
 */
export function validateSectionB(data: WhatsAppBookingFormData): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  if (!TRIP_TYPE_OPTIONS.includes(data.tripType)) {
    errors.tripType = 'اختر نوع الخدمة.';
  }

  const pickup = sanitizeText(data.pickupLocation);
  const dropoff = sanitizeText(data.dropoffLocation);

  if (!pickup) {
    errors.pickupLocation = 'حدد نقطة بداية الرحلة.';
  }

  if (!dropoff) {
    errors.dropoffLocation = 'حدد وجهة الرحلة.';
  }

  if (pickup && dropoff && normalizeLocationKey(pickup) === normalizeLocationKey(dropoff)) {
    errors.dropoffLocation = 'الوجهة مطابقة لنقطة التحرك.';
  } else if (pickup && dropoff && isAirportToAirportRoute(pickup, dropoff)) {
    errors.dropoffLocation = 'لا يمكن حجز انتقال مباشر من مطار إلى مطار عبر الاستمارة.';
  }

  // The selected service direction must agree with the actual airport endpoint.
  // This also protects restored drafts and non-UI callers from stale route types.
  if (data.tripType === 'استقبال من المطار') {
    if (pickup && !isAirportLocation(pickup)) {
      errors.pickupLocation = 'في خدمة الاستقبال، اختر المطار كنقطة للتحرك.';
    }
    if (dropoff && isAirportLocation(dropoff)) {
      errors.dropoffLocation = 'في خدمة الاستقبال، اختر عنوان الوصول وليس مطارًا آخر.';
    }
  } else if (data.tripType === 'توصيل إلى المطار') {
    if (pickup && isAirportLocation(pickup)) {
      errors.pickupLocation = 'في خدمة التوصيل إلى المطار، ابدأ من عنوانك وليس من مطار.';
    }
    if (dropoff && !isAirportLocation(dropoff)) {
      errors.dropoffLocation = 'في خدمة التوصيل إلى المطار، اختر المطار كوجهة وصول.';
    }
  } else if (pickup && isAirportLocation(pickup)) {
    errors.pickupLocation = 'هذا المسار يبدأ من مطار؛ اختر خدمة استقبال من المطار.';
  } else if (dropoff && isAirportLocation(dropoff)) {
    errors.dropoffLocation = 'هذه الوجهة مطار؛ اختر خدمة التوصيل إلى المطار.';
  }

  const today = getLocalDateInputValue();
  const tripDateVal = sanitizeText(data.tripDate);
  if (!tripDateVal) {
    errors.tripDate = 'حدد تاريخ الرحلة.';
  } else if (!isValidDateInput(tripDateVal)) {
    errors.tripDate = 'أدخل تاريخ رحلة صحيحًا.';
  } else if (tripDateVal < today) {
    errors.tripDate = 'تاريخ الرحلة لا يمكن أن يكون في الماضي.';
  }

  const tripTimeVal = sanitizeText(data.tripTime);
  if (!tripTimeVal) {
    errors.tripTime = 'حدد وقت الرحلة.';
  } else if (!isValidTimeInput(tripTimeVal)) {
    errors.tripTime = 'أدخل وقتًا صحيحًا.';
  } else if (tripDateVal === today && isTimeAlreadyPassed(tripDateVal, tripTimeVal)) {
    errors.tripTime = 'وقت الرحلة يجب أن يكون في المستقبل.';
  } else if (
    !isAtLeastMinutesFromNow(
      tripDateVal,
      tripTimeVal,
      getMinimumBookingNoticeMinutes(pickup, dropoff)
    )
  ) {
    const requiredHours = getMinimumBookingNoticeMinutes(pickup, dropoff) / 60;
    errors.tripTime = `يجب حجز الرحلة قبل موعد التحرك بـ ${requiredHours} ساعات على الأقل${requiredHours === 4 ? ' لارتباط المسار بمطار' : ''}.`;
  }

  if (data.hasReturnTrip) {
    const returnErrors = validateReturnSection(data);
    Object.assign(errors, returnErrors);
  }

  return errors;
}

export function validateReturnSection(data: WhatsAppBookingFormData): BookingValidationErrors {
  const errors: BookingValidationErrors = {};
  if (!data.hasReturnTrip) return errors;

  const today = getLocalDateInputValue();
  const retDate = sanitizeText(data.returnDate);
  const retTime = sanitizeText(data.returnTime);
  const retPickup = sanitizeText(data.returnPickupLocation);
  const retDropoff = sanitizeText(data.returnDropoffLocation);

  if (!retDate) {
    errors.returnDate = 'حدد تاريخ العودة.';
  } else if (!isValidDateInput(retDate)) {
    errors.returnDate = 'أدخل تاريخ عودة صحيحًا.';
  } else if (retDate < today) {
    errors.returnDate = 'تاريخ العودة لا يمكن أن يكون في الماضي.';
  }

  if (!retTime) {
    errors.returnTime = 'حدد وقت العودة.';
  } else if (!isValidTimeInput(retTime)) {
    errors.returnTime = 'أدخل وقت عودة صحيحًا.';
  } else if (retDate === today && isTimeAlreadyPassed(retDate, retTime)) {
    errors.returnTime = 'وقت العودة يجب أن يكون في المستقبل.';
  } else if (
    !isAtLeastMinutesFromNow(
      retDate,
      retTime,
      getMinimumBookingNoticeMinutes(retPickup, retDropoff)
    )
  ) {
    const requiredHours = getMinimumBookingNoticeMinutes(retPickup, retDropoff) / 60;
    errors.returnTime = `يجب حجز رحلة العودة قبل موعد تحركها بـ ${requiredHours} ساعات على الأقل${requiredHours === 4 ? ' لارتباط المسار بمطار' : ''}.`;
  }

  if (!retPickup) {
    errors.returnPickupLocation = 'حدد نقطة بداية رحلة العودة.';
  }

  if (!retDropoff) {
    errors.returnDropoffLocation = 'حدد وجهة رحلة العودة.';
  }

  if (
    retPickup &&
    retDropoff &&
    normalizeLocationKey(retPickup) === normalizeLocationKey(retDropoff)
  ) {
    errors.returnDropoffLocation = 'الوجهة مطابقة لنقطة التحرك في العودة.';
  } else if (retPickup && retDropoff && isAirportToAirportRoute(retPickup, retDropoff)) {
    errors.returnDropoffLocation = 'لا يمكن حجز انتقال مباشر من مطار إلى مطار في رحلة العودة.';
  }

  const outDate = sanitizeText(data.tripDate);
  const outTime = sanitizeText(data.tripTime);

  if (outDate && retDate) {
    if (retDate < outDate) {
      errors.returnDate = 'تاريخ العودة يسبق الذهاب.';
    } else if (
      outTime &&
      retTime &&
      !isAtLeastMinutesAfter(
        outDate,
        outTime,
        retDate,
        retTime,
        MINIMUM_RETURN_DEPARTURE_GAP_MINUTES
      )
    ) {
      errors.returnTime = 'يجب أن يفصل بين موعد تحرك الذهاب وموعد تحرك العودة ساعتان على الأقل.';
    }
  }

  return errors;
}

/**
 * Stage 2 Validator — Confirmed Passengers (>=1), Confirmed Luggage (>=0), Auto-Allocated Category
 */
export function validateSectionC(data: WhatsAppBookingFormData): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  const parsedPassengers = parseStrictInt(data.passengersCount);
  if (parsedPassengers === null || parsedPassengers < 1) {
    errors.passengersCount = 'حدد عدد الركاب (1 فأكثر).';
  }

  const parsedLuggage = parseStrictInt(data.luggageCount);
  if (parsedLuggage === null || parsedLuggage < 0) {
    errors.luggageCount = 'حدد عدد الحقائب (0 فأكثر).';
  }

  if (parsedPassengers !== null && parsedPassengers >= 1 && parsedLuggage !== null && parsedLuggage >= 0) {
    const alloc = allocateVehicleForTrip({
      passengersCount: parsedPassengers,
      luggageCount: parsedLuggage,
      preferredCategory: data.serviceCategory,
    });

    if (data.serviceCategory && !alloc.selectedCategoryEligible) {
      errors.serviceCategory =
        alloc.capacityExceededErrorAr || 'اختر فئة سيارة مناسبة لعدد الركاب والحقائب.';
    }
  }

  return errors;
}

/**
 * Stage 3 Validator — Customer Information
 */
export function validateSectionA(data: WhatsAppBookingFormData): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  const fullName = sanitizeText(data.fullName);
  if (!fullName) {
    errors.fullName = 'أدخل الاسم.';
  } else if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    errors.fullName = 'اكتب الاسم الأول واسم العائلة على الأقل.';
  } else if (fullName.length > 120) {
    errors.fullName = 'الاسم يجب ألا يتجاوز 120 حرفًا.';
  }

  if (!sanitizeText(data.phone)) {
    errors.phone = 'أدخل رقم الهاتف.';
  } else if (!isValidPhoneInput(data.phone)) {
    // The office takes bookings from international numbers, so any callable
    // number is accepted here; the booking worker keeps the final say.
    errors.phone = 'أدخل رقم هاتف صحيحًا.';
  }

  return errors;
}

export function validateWhatsAppBookingForm(data: WhatsAppBookingFormData): {
  isValid: boolean;
  errors: BookingValidationErrors;
  firstInvalidStep: 1 | 2 | 3 | null;
} {
  const err1 = validateSectionB(data);
  const err2 = validateSectionC(data);
  const err3 = validateSectionA(data);

  const errors: BookingValidationErrors = {
    ...err1,
    ...err2,
    ...err3,
  };

  let firstInvalidStep: 1 | 2 | 3 | null = null;
  if (Object.keys(err1).length > 0) firstInvalidStep = 1;
  else if (Object.keys(err2).length > 0) firstInvalidStep = 2;
  else if (Object.keys(err3).length > 0) firstInvalidStep = 3;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    firstInvalidStep,
  };
}

export function formatReadableDate(dateStr: string): string {
  const trimmed = sanitizeText(dateStr);
  if (!trimmed) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

const ARABIC_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const ARABIC_WEEKDAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

/**
 * The date the way it is said out loud: «الأحد 20 ديسمبر 2026». A native date
 * box prints mm/dd/yyyy in English order, which is not how this customer reads
 * a date.
 */
export function formatArabicLongDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sanitizeText(dateStr));
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${ARABIC_WEEKDAYS[date.getUTCDay()]} ${day} ${ARABIC_MONTHS[month - 1]} ${year}`;
}

/** Split a stored 24-hour time into the 12-hour parts an Arabic control shows. */
export function splitTimeInto12Hour(value: string): { hour: string; minute: string; period: 'am' | 'pm' } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(sanitizeText(value));
  if (!match) return { hour: '', minute: '', period: 'am' };
  const hours24 = Number(match[1]);
  if (Number.isNaN(hours24) || hours24 > 23) return { hour: '', minute: '', period: 'am' };
  const period: 'am' | 'pm' = hours24 >= 12 ? 'pm' : 'am';
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return { hour: String(hour12), minute: match[2], period };
}

/** Rebuild the stored 24-hour time from the Arabic 12-hour parts. */
export function compose24HourTime(hour: string, minute: string, period: 'am' | 'pm'): string {
  const hour12 = Number(hour);
  const minuteValue = Number(minute);
  if (!hour12 || hour12 < 1 || hour12 > 12 || Number.isNaN(minuteValue) || minuteValue < 0 || minuteValue > 59) return '';
  const hours24 = period === 'pm' ? (hour12 % 12) + 12 : hour12 % 12;
  return `${String(hours24).padStart(2, '0')}:${String(minuteValue).padStart(2, '0')}`;
}

/**
 * The Arabic line under a 24-hour time box, so nobody has to guess between
 * AM and PM: «6:45 مساءً».
 */
export function formatSpokenTime(timeStr: string, emptyHint = 'اختر وقت الرحلة'): string {
  const clean = sanitizeText(timeStr);
  // Nothing picked yet: the control is three selects, so there is nothing to type.
  if (!clean) return emptyHint;
  const readable = formatReadableTime(clean);
  if (!/^\d{1,2}:\d{2} (صباحاً|مساءً)$/.test(readable)) return emptyHint;
  return `الوقت المختار: ${readable}`;
}

export { formatReadableTime };


/**
 * Generates a structured Arabic dispatch message aligned with Smart Vehicle Allocation:
 * Includes allocated service category and company-assigned operational vehicle notice (no customer model choice).
 */
export function formatBookingReference(bookingId: string | null | undefined): string {
  return String(bookingId ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
}

function passengerWord(count: number): string {
  return countPassengersAr(count);
}

function luggageWord(count: number): string {
  return countLuggageAr(count);
}

function formatFareLine(label: string, value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return label + ': حسب عرض السعر';
  }
  return label + ': ' + formatEgp(value);
}

function buildFlightLine(
  airline: string | undefined,
  flightNumber: string | undefined
): string | null {
  const carrier = sanitizeText(airline);
  const flight = sanitizeText(flightNumber);
  if (!carrier && !flight) return null;
  if (!carrier) return 'رقم الرحلة: ' + flight;
  return 'الطيران: ' + carrier + (flight ? ' · رقم الرحلة: ' + flight : '');
}

/**
 * The message the customer sends to the office after a booking is recorded.
 * WhatsApp renders a single asterisk pair as bold and prints a doubled pair
 * literally, so every emphasis here uses one asterisk on each side. The order
 * reference is the first eight characters of the booking document id, which is
 * what lets the office match the message to the record.
 */
export function buildStructuredWhatsAppBookingMessage(
  data: WhatsAppBookingFormData,
  pricingSummary?: ComputedBookingPricingSummary,
  bookingId?: string | null,
): string {
  const summary = pricingSummary || computeBookingPricingSummary(data, []);
  const paxCount = summary.passengersCount ?? (parseStrictInt(data.passengersCount) || 1);
  const bagsCount = summary.luggageCount ?? (parseStrictInt(data.luggageCount) || 0);
  const allocation =
    summary.outboundAllocation ||
    allocateVehicleForTrip({
      passengersCount: paxCount,
      luggageCount: bagsCount,
      preferredCategory: data.serviceCategory,
    });
  const outboundCategory = SERVICE_CATEGORIES[allocation.effectiveCategory];

  const lines: string[] = [];
  lines.push('*' + COMPANY_SHORT_NAME_AR + '*');
  const reference = formatBookingReference(bookingId);
  if (reference) lines.push('رقم الطلب: ' + reference);
  lines.push('');
  lines.push('*بيانات العميل*');
  lines.push('الاسم: ' + sanitizeText(data.fullName));
  lines.push('الهاتف: ' + sanitizeText(data.phone));
  lines.push('');
  lines.push('*رحلة الذهاب*');
  lines.push('من: ' + sanitizeText(data.pickupLocation));
  lines.push('إلى: ' + sanitizeText(data.dropoffLocation));
  lines.push('الموعد: ' + formatReadableDate(data.tripDate) + ' · ' + formatReadableTime(data.tripTime));
  lines.push(
    'الفئة: ' + outboundCategory.titleAr +
    ' · ' + passengerWord(paxCount) +
    ' · ' + luggageWord(bagsCount)
  );
  const outboundFlight = shouldShowAirportFlightFields(data.tripType)
    ? buildFlightLine(data.airline, data.flightNumber)
    : null;
  if (outboundFlight) lines.push(outboundFlight);

  if (data.hasReturnTrip) {
    const returnAllocation =
      summary.returnAllocation ||
      allocateVehicleForTrip({
        passengersCount: paxCount,
        luggageCount: bagsCount,
        preferredCategory: data.returnUseDifferentCategory
          ? data.returnServiceCategory
          : allocation.effectiveCategory,
      });
    const returnCategory = SERVICE_CATEGORIES[returnAllocation.effectiveCategory];
    lines.push('');
    lines.push('*رحلة العودة*');
    lines.push('من: ' + sanitizeText(data.returnPickupLocation));
    lines.push('إلى: ' + sanitizeText(data.returnDropoffLocation));
    lines.push('الموعد: ' + formatReadableDate(data.returnDate) + ' · ' + formatReadableTime(data.returnTime));
    lines.push('الفئة: ' + returnCategory.titleAr);
  }

  lines.push('');
  lines.push('*الحساب*');
  lines.push(formatFareLine('الذهاب', summary.outboundPriceEgp));
  if (data.hasReturnTrip) lines.push(formatFareLine('العودة', summary.returnPriceEgp));
  lines.push(formatFareLine('الإجمالي', summary.totalPriceEgp));

  if (data.isSpecialOccasionBooking && shouldShowOccasionContext(data.tripType)) {
    const occasion = [sanitizeText(data.occasionType), sanitizeText(data.occasionDetails)]
      .filter(Boolean)
      .join(' · ');
    if (occasion) {
      lines.push('');
      lines.push('*المناسبة*');
      lines.push(occasion);
    }
  }

  lines.push('');
  lines.push('العنوان التفصيلي (الشارع/المبنى) نأكده معك على واتساب قبل الرحلة.');
  lines.push('بانتظار تأكيدكم لاعتماد الحجز، وسيتواصل معكم فريق المكتب.');
  lines.push('*رحلة تليق بوجهتك.*');
  return lines.join('\n');
}

export function buildWhatsAppClickToChatUrl(message: string): string {
  return `${WHATSAPP_CLICK_TO_CHAT_BASE}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppWebFallbackUrl(message: string): string {
  return `${WHATSAPP_WEB_FALLBACK_BASE}&text=${encodeURIComponent(message)}`;
}

export function openWhatsAppSafely(url: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return true;
  } catch {
    return false;
  }
}

export function inferTripTypeFromRoute(origin: string, destination: string): TripTypeOption {
  const orig = sanitizeText(origin);
  const dest = sanitizeText(destination);

  if (isAirportLocation(orig)) return 'استقبال من المطار';
  if (isAirportLocation(dest)) return 'توصيل إلى المطار';
  if (
    dest.includes('الساحل') ||
    dest.includes('مارينا') ||
    dest.includes('العلمين') ||
    orig.includes('الساحل')
  ) {
    return 'رحلة خاصة أو سياحية';
  }
  return 'انتقال داخلي';
}
