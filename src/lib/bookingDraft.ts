import type { WhatsAppBookingFormData } from './whatsappBooking';

export const BOOKING_DRAFT_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Drafts are tab-scoped but may survive a long-lived tab. Require a finite,
 * future expiry within the supported six-hour retention window.
 */
export function isBookingDraftExpiryValid(expiresAt: unknown, now = Date.now()): expiresAt is number {
  return typeof expiresAt === "number" &&
    Number.isFinite(expiresAt) &&
    expiresAt > now &&
    expiresAt <= now + BOOKING_DRAFT_TTL_MS;
}

/**
 * The draft keeps the trip the customer is filling in, never the coordinates
 * that came with a picked place.
 *
 * A coordinate is where the customer actually is, and sessionStorage is plain
 * readable text for any script on the page. The address text plus the city the
 * customer confirmed are enough for the booking worker: it prices a leg from
 * that label and city exactly as it does for a quick-location pick, so a
 * reloaded draft still shows the same fare. Coordinates stay in memory for the
 * submission made in the same page load.
 */
export const DRAFT_COORDINATE_FIELDS = [
  'pickupLatitude',
  'pickupLongitude',
  'dropoffLatitude',
  'dropoffLongitude',
  'returnPickupLatitude',
  'returnPickupLongitude',
  'returnDropoffLatitude',
  'returnDropoffLongitude',
] as const satisfies readonly (keyof WhatsAppBookingFormData)[];

export type PersistedBookingDraft = Omit<
  WhatsAppBookingFormData,
  (typeof DRAFT_COORDINATE_FIELDS)[number]
>;

/**
 * Build the object that goes into sessionStorage.
 *
 * Every field is named here on purpose: a new required field on the form stops
 * this from compiling until the draft decides what to keep, and no coordinate
 * can reach storage through a spread of the live form state.
 */
export function toPersistedBookingDraft(formData: WhatsAppBookingFormData): PersistedBookingDraft {
  return {
    tripType: formData.tripType,
    pickupLocation: formData.pickupLocation,
    dropoffLocation: formData.dropoffLocation,
    pickupCity: formData.pickupCity,
    dropoffCity: formData.dropoffCity,
    tripDate: formData.tripDate,
    tripTime: formData.tripTime,
    isSpecialOccasionBooking: formData.isSpecialOccasionBooking,
    occasionType: formData.occasionType,
    occasionDetails: formData.occasionDetails,
    airline: formData.airline,
    flightNumber: formData.flightNumber,
    hasReturnTrip: formData.hasReturnTrip,
    returnDate: formData.returnDate,
    returnTime: formData.returnTime,
    returnPickupLocation: formData.returnPickupLocation,
    returnDropoffLocation: formData.returnDropoffLocation,
    returnPickupCity: formData.returnPickupCity,
    returnDropoffCity: formData.returnDropoffCity,
    returnUseDifferentCategory: formData.returnUseDifferentCategory,
    returnServiceCategory: formData.returnServiceCategory,
    passengersCount: formData.passengersCount,
    luggageCount: formData.luggageCount,
    serviceCategory: formData.serviceCategory,
    fullName: formData.fullName,
    phone: formData.phone,
    consentAccepted: formData.consentAccepted,
  };
}
