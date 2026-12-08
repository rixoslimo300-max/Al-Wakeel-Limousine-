import { SERVICE_CATEGORIES } from './bookingEngine';
import type { DailyRentalPackage } from './bookingEngine';
import type { ComputedBookingPricingSummary, WhatsAppBookingFormData } from './whatsappBooking';

export interface CustomerDirectoryProfileInput {
  displayName: string;
  phone: string;
  email?: string | null;
  emailVerified?: boolean;
  updatedAt: string;
}

/**
 * Build the minimal customer-directory profile allowed by Firestore rules.
 * This is written by the signed-in customer (including anonymous booking users)
 * after a booking is safely persisted. Unverified email addresses are omitted.
 */
export function buildCustomerDirectoryProfile(input: CustomerDirectoryProfileInput) {
  const profile: {
    displayName: string;
    phone: string;
    updatedAt: string;
    email?: string;
  } = {
    displayName: (input.displayName.trim() || 'عميل الوكيل').slice(0, 80),
    phone: input.phone.trim().slice(0, 35),
    updatedAt: input.updatedAt.slice(0, 40),
  };

  const email = input.email?.trim();
  if (input.emailVerified && email) {
    profile.email = email.slice(0, 254);
  }

  return profile;
}

/**
 * Build the canonical Firestore booking payload. Return-trip details are stored
 * as first-class fields so operations can filter and schedule each leg separately.
 */
export function buildTransferBookingRecord(
  data: WhatsAppBookingFormData,
  pricingSummary: ComputedBookingPricingSummary,
  customerId: string,
  customerEmail: string,
  createdAt: string
) {
  const vehicleCategory = pricingSummary.outboundAllocation?.effectiveCategory || 'sedan_comfort';
  const categoryMeta = SERVICE_CATEGORIES[vehicleCategory];
  const returnCategory = pricingSummary.returnAllocation?.effectiveCategory || vehicleCategory;
  const returnCategoryMeta = SERVICE_CATEGORIES[returnCategory];
  const notesCombined = [
    data.notes?.trim(),
    data.airline ? `شركة الطيران: ${data.airline}` : '',
    data.flightNumber ? `رقم الرحلة: ${data.flightNumber}` : '',
    data.actualArrivalTime ? `موعد الوصول الفعلي: ${data.actualArrivalTime}` : '',
    data.hasReturnTrip ? `رحلة عودة: ${data.returnDate} ${data.returnTime} (من ${data.returnPickupLocation} إلى ${data.returnDropoffLocation})` : '',
    (data.additionalStops || []).some((stop) => stop.trim())
      ? `محطات إضافية بالترتيب: ${data.additionalStops.filter((stop) => stop.trim()).join(' ← ')}`
      : '',
    data.companyName ? `الجهة/الشركة: ${data.companyName}` : '',
  ].filter(Boolean).join(' | ');

  return {
    customerId,
    customerName: data.fullName.trim(),
    customerPhone: data.phone.trim(),
    customerEmail,
    serviceId: 'transfer-booking',
    serviceName: `${data.tripType}: ${data.pickupLocation} إلى ${data.dropoffLocation}`,
    vehicleCategoryId: categoryMeta?.legacyVehicleCategoryId || vehicleCategory,
    pickupLocation: data.pickupLocation.trim(),
    dropoffLocation: data.dropoffLocation.trim(),
    ...(data.pickupCity ? { pickupCity: data.pickupCity } : {}),
    ...(data.dropoffCity ? { dropoffCity: data.dropoffCity } : {}),
    pickupDateTime: `${data.tripDate}T${data.tripTime || '00:00'}`,
    passengersCount: pricingSummary.passengersCount || 1,
    luggageCount: pricingSummary.luggageCount || 0,
    notes: notesCombined,
    status: 'pending_review' as const,
    // The legacy aggregate field must represent the complete trip price only.
    // Never fall back to the outbound leg when a return leg still requires a quote.
    estimatedPrice: pricingSummary.totalPriceEgp ?? 0,
    outboundPrice: pricingSummary.outboundPriceEgp,
    outboundPricingType: pricingSummary.outboundPriceEgp !== null ? ('fixed' as const) : ('quote_required' as const),
    paymentStatus: 'unpaid' as const,
    createdAt,
    tripType: data.tripType,
    ...(data.airline.trim() ? { airline: data.airline.trim() } : {}),
    ...(data.flightNumber.trim() ? { flightNumber: data.flightNumber.trim() } : {}),
    ...(data.actualArrivalTime.trim() ? { actualArrivalTime: data.actualArrivalTime.trim() } : {}),
    serviceCategory: vehicleCategory,
    serviceCategoryLabel: categoryMeta?.fullLabelAr || 'فئة الخدمة',
    pricingType: pricingSummary.totalPriceEgp !== null ? ('fixed' as const) : ('quote_required' as const),
    assignmentStatus: 'unassigned' as const,
    hasReturnTrip: data.hasReturnTrip,
    ...(data.hasReturnTrip ? {
      returnPickupLocation: data.returnPickupLocation.trim(),
      returnDropoffLocation: data.returnDropoffLocation.trim(),
      ...(data.returnPickupCity ? { returnPickupCity: data.returnPickupCity } : {}),
      ...(data.returnDropoffCity ? { returnDropoffCity: data.returnDropoffCity } : {}),
      returnPickupDateTime: `${data.returnDate}T${data.returnTime || '00:00'}`,
      returnAirline: data.returnAirline.trim(),
      returnFlightNumber: data.returnFlightNumber.trim(),
      returnActualArrivalTime: data.returnActualArrivalTime.trim(),
      returnServiceCategory: returnCategory,
      returnServiceCategoryLabel: returnCategoryMeta?.fullLabelAr || 'فئة الخدمة',
      returnPrice: pricingSummary.returnPriceEgp,
      returnPricingType: pricingSummary.returnPriceEgp !== null ? ('fixed' as const) : ('quote_required' as const),
    } : {}),
  };
}


/**
 * Build the existing Firestore-allowed daily-rental payload from the exact
 * package object also used to render and compose the customer's WhatsApp request.
 * Keep the payload additive only through fields already accepted by Firestore rules.
 */
export function buildDailyRentalBookingRecord(input: {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  pkg: DailyRentalPackage;
  usageDate: string;
  startTime: string;
  notes?: string;
  createdAt: string;
}) {
  const name = input.customerName.trim();
  const phone = input.customerPhone.trim();
  return {
    customerId: input.customerId,
    customerName: name,
    customerPhone: phone,
    customerEmail: input.customerEmail,
    serviceId: 'daily-rental',
    serviceName: `تأجير يومي - ${input.pkg.titleAr}`,
    vehicleCategoryId: 'sedan_comfort',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: input.pkg.titleAr,
    pickupDateTime: `${input.usageDate}T${input.startTime || '09:00'}`,
    passengersCount: 4,
    luggageCount: 0,
    notes: input.notes?.trim() || '',
    status: 'pending_review' as const,
    estimatedPrice: input.pkg.priceEgp,
    paymentStatus: 'unpaid' as const,
    createdAt: input.createdAt,
    serviceCategory: 'sedan_comfort' as const,
    serviceCategoryLabel: input.pkg.titleAr,
    pricingType: 'fixed' as const,
    assignmentStatus: 'unassigned' as const,
  };
}
