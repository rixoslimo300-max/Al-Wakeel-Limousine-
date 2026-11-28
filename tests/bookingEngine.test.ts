import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateVehicleForTrip, calculateTripQuote, getLocalDateInputValue } from '../src/lib/bookingEngine.ts';
import { buildTransferBookingRecord } from '../src/lib/bookingRecord.ts';
import type { ComputedBookingPricingSummary, WhatsAppBookingFormData } from '../src/lib/whatsappBooking.ts';

test('formats the local calendar date without converting it to UTC', () => {
  const localDate = new Date(2026, 10, 28, 0, 30, 0);
  assert.equal(getLocalDateInputValue(localDate), '2026-11-28');
});

test('pads single-digit months and days for date inputs', () => {
  const localDate = new Date(2026, 0, 5, 12, 0, 0);
  assert.equal(getLocalDateInputValue(localDate), '2026-01-05');
});

test('vehicle allocation follows passenger and luggage capacity together', () => {
  const fourPassengersFourBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 4 });
  assert.equal(fourPassengersFourBags.effectiveCategory, 'suv_premium');

  const fourPassengersFiveBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 5 });
  assert.equal(fourPassengersFiveBags.effectiveCategory, 'mini_van');
  assert.equal(fourPassengersFiveBags.matrixVehicleId, 'mitsubishi-xpander');

  const fourPassengersSixBags = allocateVehicleForTrip({ passengersCount: 4, luggageCount: 6 });
  assert.equal(fourPassengersSixBags.effectiveCategory, 'mini_van');
  assert.equal(fourPassengersSixBags.matrixVehicleId, 'toyota-hiace-m55');

  const fivePassengersOneBag = allocateVehicleForTrip({ passengersCount: 5, luggageCount: 1 });
  assert.equal(fivePassengersOneBag.effectiveCategory, 'mini_van');
  assert.equal(fivePassengersOneBag.matrixVehicleId, 'toyota-hiace-m55');
});

test('premium mini van is available only within its stated capacity', () => {
  const eligible = allocateVehicleForTrip({
    passengersCount: 4,
    luggageCount: 5,
    preferredCategory: 'mini_van_premium',
  });
  assert.equal(eligible.effectiveCategory, 'mini_van_premium');

  const tooManyPassengers = allocateVehicleForTrip({
    passengersCount: 5,
    luggageCount: 2,
    preferredCategory: 'mini_van_premium',
  });
  assert.notEqual(tooManyPassengers.effectiveCategory, 'mini_van_premium');

  const tooManyBags = allocateVehicleForTrip({
    passengersCount: 3,
    luggageCount: 6,
    preferredCategory: 'mini_van_premium',
  });
  assert.notEqual(tooManyBags.effectiveCategory, 'mini_van_premium');
});


const baseTransferForm = (): WhatsAppBookingFormData => ({
  tripType: 'توصيل إلى المطار',
  pickupLocation: 'الإسكندرية',
  dropoffLocation: 'مطار برج العرب الدولي',
  tripDate: '2026-12-01',
  tripTime: '10:00',
  airline: '',
  flightNumber: '',
  actualArrivalTime: '',
  hasReturnTrip: true,
  returnDate: '2026-12-05',
  returnTime: '18:30',
  returnPickupLocation: 'مطار برج العرب الدولي',
  returnDropoffLocation: 'الإسكندرية',
  returnUseDifferentCategory: false,
  returnServiceCategory: null,
  passengersCount: '2',
  luggageCount: '1',
  serviceCategory: 'sedan_comfort',
  fullName: 'Test Customer',
  phone: '+201000000000',
  companyName: '',
  notes: 'Test note',
});

const pricingRules = [
  {
    id: 'outbound-route',
    serviceId: 'transfer-booking',
    vehicleCategoryId: 'sedan_comfort',
    routeName: 'Alexandria to Borg El Arab',
    baseRate: 0,
    notes: '',
    origin: 'الإسكندرية',
    destination: 'مطار برج العرب الدولي',
    sedanPrice: 500,
    bidirectional: false,
  },
  {
    id: 'return-route',
    serviceId: 'transfer-booking',
    vehicleCategoryId: 'sedan_comfort',
    routeName: 'Borg El Arab to Alexandria',
    baseRate: 0,
    notes: '',
    origin: 'مطار برج العرب الدولي',
    destination: 'الإسكندرية',
    sedanPrice: 650,
    bidirectional: false,
  },
];

test('calculates outbound and return prices independently for their own routes', () => {
  const form = baseTransferForm();
  const outbound = calculateTripQuote({
    origin: form.pickupLocation,
    destination: form.dropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  const returning = calculateTripQuote({
    origin: form.returnPickupLocation,
    destination: form.returnDropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  assert.equal(outbound.fixedPrice, 500);
  assert.equal(returning.fixedPrice, 650);
  assert.equal(outbound.fixedPrice! + returning.fixedPrice!, 1150);
});

test('an unlisted return route requires a quote while outbound remains priced', () => {
  const form = baseTransferForm();
  const outbound = calculateTripQuote({
    origin: form.pickupLocation,
    destination: form.dropoffLocation,
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  const returning = calculateTripQuote({
    origin: form.returnPickupLocation,
    destination: 'وجهة غير مسجلة',
    passengersCount: 2,
    luggageCount: 1,
    serviceCategory: 'sedan_comfort',
    pricingRules,
  });
  assert.equal(outbound.fixedPrice, 500);
  assert.equal(returning.fixedPrice, null);
  assert.equal(returning.requiresCustomQuote, true);
});

test('stores return trip as structured booking fields and retains a readable legacy note', () => {
  const form = baseTransferForm();
  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: { effectiveCategory: 'sedan_comfort' },
    returnAllocation: { effectiveCategory: 'sedan_comfort' },
    outboundPriceEgp: 500,
    returnPriceEgp: 650,
    totalPriceEgp: 1150,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-28T12:00:00.000Z');
  assert.equal(record.hasReturnTrip, true);
  assert.equal(record.returnPickupLocation, 'مطار برج العرب الدولي');
  assert.equal(record.returnDropoffLocation, 'الإسكندرية');
  assert.equal(record.returnPickupDateTime, '2026-12-05T18:30');
  assert.equal(record.returnEstimatedPrice, 650);
  assert.equal(record.returnPricingType, 'fixed');
  assert.match(record.notes, /رحلة عودة/);
});

test('does not emit return-leg fields for a one-way booking', () => {
  const form = baseTransferForm();
  form.hasReturnTrip = false;
  const summary = {
    passengersCount: 2,
    luggageCount: 1,
    outboundAllocation: { effectiveCategory: 'sedan_comfort' },
    returnAllocation: { effectiveCategory: 'sedan_comfort' },
    outboundPriceEgp: 500,
    returnPriceEgp: null,
    totalPriceEgp: 500,
  } as unknown as ComputedBookingPricingSummary;
  const record = buildTransferBookingRecord(form, summary, 'customer-uid', '', '2026-11-28T12:00:00.000Z');
  assert.equal(record.hasReturnTrip, false);
  assert.equal('returnPickupLocation' in record, false);
});
