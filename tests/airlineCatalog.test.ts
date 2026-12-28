import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRLINE_CATALOG, lookupAirlineByFlightNumber, normalizeFlightNumber } from '../src/data/airlineCatalog.ts';
import type { WhatsAppBookingFormData } from '../src/lib/whatsappBooking.ts';

test('recognizes IATA designators from common passenger flight-number formats', () => {
  for (const input of ['MS 612', 'ms612', 'MS-612', 'XY 203', '5W 123', 'E5 901']) {
    assert.equal(lookupAirlineByFlightNumber(input).status, 'known', input);
  }
  const egyptAir = lookupAirlineByFlightNumber('ms 612');
  assert.equal(egyptAir.status, 'known');
  if (egyptAir.status === 'known') {
    assert.equal(egyptAir.airline.nameAr, 'مصر للطيران');
    assert.equal(egyptAir.airline.iata, 'MS');
    assert.equal(egyptAir.airline.icao, 'MSR');
  }
});

test('normalizes Arabic and Persian digits without changing the original input field', () => {
  assert.equal(normalizeFlightNumber('ms ٦١٢'), 'MS612');
  assert.equal(normalizeFlightNumber('xy ۲۰۳'), 'XY203');
  assert.equal(lookupAirlineByFlightNumber('ms ٦١٢').status, 'known');
});

test('unknown airline codes are not guessed and remain non-blocking lookup results', () => {
  const result = lookupAirlineByFlightNumber('ZZ 123');
  assert.equal(result.status, 'unknown');
  if (result.status === 'unknown') assert.equal(result.iata, 'ZZ');
});

test('incomplete and malformed flight numbers are distinguished from unknown airline codes', () => {
  assert.equal(lookupAirlineByFlightNumber('MS').status, 'incomplete');
  assert.equal(lookupAirlineByFlightNumber('MS ABC').status, 'invalid');
  assert.equal(lookupAirlineByFlightNumber('612').status, 'invalid');
  assert.equal(lookupAirlineByFlightNumber('').status, 'empty');
});

test('the airline catalog has unique IATA and ICAO codes and complete two/three-character identifiers', () => {
  const iata = AIRLINE_CATALOG.map((airline) => airline.iata);
  const icao = AIRLINE_CATALOG.map((airline) => airline.icao);
  assert.equal(new Set(iata).size, iata.length);
  assert.equal(new Set(icao).size, icao.length);
  for (const airline of AIRLINE_CATALOG) {
    assert.match(airline.iata, /^[A-Z0-9]{2}$/);
    assert.match(airline.icao, /^[A-Z]{3}$/);
  }
});

test('the booking form derives airline identity from the flight number and makes the company field read-only', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync('src/components/BookingModal.tsx', 'utf8');
  assert.match(source, /import\('\.\.\/data\/airlineCatalog'\)\.then\(\(\{ lookupAirlineByFlightNumber \}\)/);
  assert.match(source, /previous\.flightNumber === rawFlightNumber[\s\S]{0,150}result\.airline\.nameAr/);
  assert.match(source, /id="bk-airline"[\s\S]{0,220}readOnly/);
  assert.match(source, /لم نتعرف على رمز شركة الطيران/);
  assert.match(source, /ويمكنك إرسال الطلب بدونه تحديد الشركة تلقائيًا/);
});

test('WhatsApp text labels an unrecognized carrier as a flight number only, never as a guessed airline', async () => {
  const { buildStructuredWhatsAppBookingMessage } = await import('../src/lib/whatsappBooking.ts');
  const data: WhatsAppBookingFormData = {
    tripType: 'استقبال من المطار',
    pickupLocation: 'مطار القاهرة الدولي',
    dropoffLocation: 'مدينة نصر، القاهرة',
    tripDate: '2026-12-30',
    tripTime: '10:00',
    isSpecialOccasionBooking: false,
    occasionType: '',
    occasionDetails: '',
    airline: '',
    flightNumber: 'ZZ 123',
    hasReturnTrip: false,
    returnDate: '',
    returnTime: '',
    returnPickupLocation: '',
    returnDropoffLocation: '',
    returnUseDifferentCategory: false,
    returnServiceCategory: null,
    passengersCount: '1',
    luggageCount: '0',
    serviceCategory: 'sedan_comfort',
    fullName: 'Test',
    phone: '01000000000',
  };
  const message = buildStructuredWhatsAppBookingMessage(data);
  assert.match(message, /رقم الرحلة: ZZ 123/);
  assert.doesNotMatch(message, /الطيران: ZZ 123/);
});
