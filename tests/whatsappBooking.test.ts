import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_ROUTE_PRICING } from '../src/lib/bookingEngine.ts';
import {
  computeBookingPricingSummary,
  validateReturnSection,
  validateSectionB,
  type WhatsAppBookingFormData,
} from '../src/lib/whatsappBooking.ts';

function makeBooking(overrides: Partial<WhatsAppBookingFormData> = {}): WhatsAppBookingFormData {
  return {
    tripType: 'توصيل إلى المطار',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
    tripDate: '2099-06-15',
    tripTime: '10:00',
    airline: '',
    flightNumber: '',
    actualArrivalTime: '',
    hasReturnTrip: true,
    returnDate: '2099-06-16',
    returnTime: '10:00',
    returnPickupLocation: 'مطار برج العرب الدولي',
    returnDropoffLocation: 'الإسكندرية',
    returnUseDifferentCategory: false,
    returnServiceCategory: null,
    passengersCount: '2',
    passengersFromQuickBar: false,
    luggageCount: '2',
    serviceCategory: 'sedan_comfort',
    fullName: 'عميل تجريبي',
    phone: '01000000000',
    companyName: '',
    notes: '',
    ...overrides,
  };
}

test('outbound and return legs are priced independently; a quote-required return never becomes a partial total', () => {
  const data = makeBooking({
    returnDropoffLocation: 'عنوان غير مدرج',
  });
  const summary = computeBookingPricingSummary(data, OFFICIAL_ROUTE_PRICING);

  assert.equal(summary.outboundPriceEgp, 850);
  assert.equal(summary.returnPriceEgp, null);
  assert.equal(summary.returnQuote?.quoteReason, 'unlisted_route');
  assert.equal(summary.totalPriceEgp, null);
  assert.equal(summary.requiresPriceReview, true);
});

test('unconfigured route returns a quote state instead of a zero or guessed price', () => {
  const data = makeBooking({
    pickupLocation: 'عنوان غير مدرج 1',
    dropoffLocation: 'عنوان غير مدرج 2',
    hasReturnTrip: false,
  });
  const summary = computeBookingPricingSummary(data, OFFICIAL_ROUTE_PRICING);

  assert.equal(summary.outboundPriceEgp, null);
  assert.equal(summary.totalPriceEgp, null);
  assert.equal(summary.requiresPriceReview, true);
  assert.equal(summary.outboundQuote?.quoteReason, 'unlisted_route');
});

test('same-day return cannot be earlier than the outbound departure', () => {
  const data = makeBooking({
    tripDate: '2099-06-15',
    tripTime: '10:00',
    returnDate: '2099-06-15',
    returnTime: '09:59',
  });
  const errors = validateReturnSection(data);
  assert.equal(errors.returnTime, 'وقت العودة يجب أن يكون بعد الذهاب.');
});

test('invalid time formats are rejected before a booking can advance', () => {
  const data = makeBooking({
    hasReturnTrip: false,
    tripTime: '29:75',
  });
  const errors = validateSectionB(data);
  assert.equal(errors.tripTime, 'أدخل وقتًا صحيحًا.');
});
