import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRLINE_CATALOG, lookupAirlineByFlightNumber, normalizeFlightNumber } from '../src/data/airlineCatalog.ts';

test('recognizes IATA designators from common passenger flight-number formats', () => {
  for (const input of ['MS 612', 'ms612', 'MS-612', 'XY 203', '5W 123', 'E5 901', 'SV411', 'sv 411']) {
    assert.equal(lookupAirlineByFlightNumber(input).status, 'known', input);
  }
  const saudi = lookupAirlineByFlightNumber('SV411');
  assert.equal(saudi.status, 'known');
  if (saudi.status === 'known') {
    assert.equal(saudi.airline.nameAr, 'الخطوط السعودية');
    assert.equal(saudi.airline.iata, 'SV');
    assert.equal(saudi.airline.icao, 'SVA');
    assert.equal(saudi.flightDigits, '411');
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
  assert.match(source, /رمز الشركة \(\{flightLookup\.iata\}\) غير معروف/);
  
});

test('WhatsApp message builder labels unknown-carrier input as a flight number only', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync('src/lib/whatsappBooking.ts', 'utf8');
  assert.match(source, /if \(!carrier\) return 'رقم الرحلة: ' \+ flight/);
  assert.match(source, /return 'الطيران: ' \+ carrier \+ \(flight \? ' · رقم الرحلة: ' \+ flight : ''\)/);
});
