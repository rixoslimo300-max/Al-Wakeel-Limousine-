import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { syncTripTypeWithRoute } from '../src/lib/bookingEngine.ts';
import { validateSectionB, type WhatsAppBookingFormData } from '../src/lib/whatsappBooking.ts';

/**
 * Guards for the form-state fixes: a refused route must leave the fields, the
 * city and the price describing the same trip, the service type must follow the
 * route, and the small readability fixes must stay in place.
 */

const modal = () => readFileSync(join(process.cwd(), 'src/components/BookingModal.tsx'), 'utf8');
const app = () => readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
const css = () => readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');

test('the service type follows the route instead of describing another trip', () => {
  assert.equal(syncTripTypeWithRoute('توصيل إلى المطار', 'الإسكندرية', 'مطار برج العرب الدولي'), 'توصيل إلى المطار');
  assert.equal(syncTripTypeWithRoute('استقبال من المطار', 'مطار برج العرب الدولي', 'الإسكندرية'), 'استقبال من المطار');
  // The reported case: an airport type left on a coastal trip.
  assert.equal(syncTripTypeWithRoute('توصيل إلى المطار', 'الإسكندرية', 'مارينا، الساحل الشمالي'), 'انتقال داخلي');
  assert.equal(syncTripTypeWithRoute('استقبال من المطار', 'الإسكندرية', 'مارينا، الساحل الشمالي'), 'انتقال داخلي');
  // A route that gains an airport switches to that direction.
  assert.equal(syncTripTypeWithRoute('انتقال داخلي', 'الإسكندرية', 'مطار برج العرب الدولي'), 'توصيل إلى المطار');
  assert.equal(syncTripTypeWithRoute('انتقال داخلي', 'مطار القاهرة الدولي', 'الإسكندرية'), 'استقبال من المطار');
  // A deliberate special-occasion choice between two cities is never overwritten.
  assert.equal(syncTripTypeWithRoute('رحلة خاصة أو سياحية', 'الإسكندرية', 'مارينا، الساحل الشمالي'), 'رحلة خاصة أو سياحية');
  // Two airports is refused by the route rules; the type is left for that message.
  assert.equal(syncTripTypeWithRoute('توصيل إلى المطار', 'مطار القاهرة الدولي', 'مطار برج العرب الدولي'), 'توصيل إلى المطار');
});

test('a refused airport-to-airport change leaves the priced route intact', () => {
  const source = modal();
  assert.match(source, /rejectedEndpointRef\.current = true;/);
  assert.match(source, /return false;/);
  // The city is only cleared when the change was accepted, so the price that
  // depends on it cannot flip to a quote under a route that stayed the same.
  assert.match(source, /if \(handleEndpointChange\('pickupLocation', value\)\) updateField\('pickupCity', ''\)/);
  assert.match(source, /if \(handleEndpointChange\('dropoffLocation', value\)\) updateField\('dropoffCity', ''\)/);
  assert.match(source, /if \(handleEndpointChange\('pickupLocation', loc\)\) updateField\('pickupCity', getQuickLocationCity\(loc\)\)/);
  // A refused place never writes its coordinates or city either.
  assert.match(source, /onCityChange=\{\(city\) => \{ if \(!rejectedEndpointRef\.current\) updateField\('pickupCity', city\); \}\}/);
  assert.match(source, /onPlaceSelected=\{\(place\) => \{ if \(rejectedEndpointRef\.current\) return;/);
});

test('the route endpoints start empty with clear Arabic prompts, without an implicit airport trip', () => {
  const source = modal();
  const start = source.indexOf('const DEFAULT_FORM_DATA');
  const defaults = source.slice(start, start + 1600);
  assert.match(defaults, /pickupLocation: ''/);
  assert.match(defaults, /dropoffLocation: ''/);
  assert.match(defaults, /pickupCity: ''/);
  assert.match(defaults, /dropoffCity: ''/);
  assert.match(defaults, /passengersCount: '1'/);
  assert.match(defaults, /luggageCount: '0'/);
  assert.ok(source.includes('placeholder="ادخل مكان التحرك"'));
  assert.ok(source.includes('placeholder="الوجهة او مكان الوصول"'));
  assert.ok(source.includes("const nextOrigin = preselectedOrigin || prev.pickupLocation || ''"));
  assert.ok(source.includes("const nextDest = preselectedDestination || prev.dropoffLocation || ''"));
});

test('legacy implicit Alexandria to Borg El Arab drafts are cleared, while custom routes remain', () => {
  const source = modal();
  assert.match(source, /Migrate the former implicit Alexandria to Borg El Arab route/);
  assert.ok(source.includes("merged.pickupLocation.trim() === 'الإسكندرية'"));
  assert.ok(source.includes("merged.dropoffLocation.trim() === 'مطار برج العرب الدولي'"));
  assert.ok(source.includes("merged.pickupLocation = ''"));
  assert.ok(source.includes("merged.dropoffLocation = ''"));
});

test('one label per field: the booking fields print their own label only', () => {
  const source = modal();
  const usages = source.match(/variant="single"[\s\S]{0,80}?showLabel=\{false\}/g) || [];
  assert.equal(usages.length, 4, 'all four endpoint fields hide the inner label');
});

test('a wrong phone number is reported on the field, not after send', () => {
  const source = modal();
  assert.match(source, /const validatePhoneOnBlur/);
  assert.ok(source.includes('onBlur={validatePhoneOnBlur}'));
});

test('the daily rental date says which date it is', () => {
  assert.match(modal(), /emptyHint="اختر تاريخ الاستخدام من التقويم"/);
});

test('the price status line does not push the header down', () => {
  assert.match(app(), /fixed inset-x-0 bottom-4 z-50/);
  assert.doesNotMatch(app(), /<div className="mx-auto max-w-7xl px-4 pt-3" role="status"/);
});

test('the category table says it scrolls on a phone, and the journey labels are readable', () => {
  const editorial = readFileSync(join(process.cwd(), 'src/components/ServiceCategoriesEditorial.tsx'), 'utf8');
  assert.match(editorial, /اسحب الجدول أفقيًا/);
  const style = css();
  const journeyLabel = style.match(/\.aw-journey-stop>span\{([^}]*)\}/)?.[1] || '';
  const journeyLabelSize = Number(journeyLabel.match(/font-size:(\d+(?:\.\d+)?)px/)?.[1]);
  assert.ok(journeyLabelSize >= 13, `the journey labels must stay readable on a phone (got ${journeyLabelSize}px)`);
});


test('blur never moves the customer to another field; step changes stay explicit', () => {
  const source = modal();
  assert.equal(source.includes('advanceToNextRequiredField'), false);
  assert.equal(source.includes('advanceDailyFlow'), false);
  assert.equal(source.includes('aw-guided-flow'), false);
  assert.equal(source.includes('onBlur={(event) => advance'), false);
  assert.ok(source.includes('const handleNextPage = () =>'));
  assert.ok(source.includes('const handleNextCapacityPage = () =>'));
  assert.ok(source.includes('setPage(2);'));
  assert.ok(source.includes('setPage(3);'));
  // Enter remains a deliberate keyboard action, not a blur side effect.
  assert.ok(source.includes('const handleRequiredFieldEnter = ('));
});


test('airport transfer fields switch to canonical airport selectors in both directions and on return legs', () => {
  const source = modal();
  assert.match(source, /const AIRPORT_LOCATION_OPTIONS = STANDARD_JOURNEY_LOCATIONS\.filter\(\(location\) => location\.isAirport\)/);
  assert.match(source, /formData\.tripType === 'استقبال من المطار' \? \([\s\S]{0,250}<AirportLocationSelect/);
  assert.match(source, /formData\.tripType === 'توصيل إلى المطار' \? \([\s\S]{0,250}<AirportLocationSelect/);
  assert.match(source, /handleAirportEndpointSelection\('pickupLocation', 'pickupCity', value\)/);
  assert.match(source, /handleAirportEndpointSelection\('dropoffLocation', 'dropoffCity', value\)/);
  assert.match(source, /isAirportLocation\(formData\.returnPickupLocation\) \|\| \(!formData\.returnPickupLocation && isAirportLocation\(formData\.dropoffLocation\)\)/);
  assert.match(source, /isAirportLocation\(formData\.returnDropoffLocation\) \|\| \(!formData\.returnDropoffLocation && isAirportLocation\(formData\.pickupLocation\)\)/);
});

test('the validator rejects a route whose selected airport direction does not match its endpoints', () => {
  const base = {
    tripDate: '2099-01-01',
    tripTime: '12:00',
    hasReturnTrip: false,
    returnDate: '',
    returnTime: '',
    returnPickupLocation: '',
    returnDropoffLocation: '',
  } as unknown as WhatsAppBookingFormData;

  const arrivalErrors = validateSectionB({
    ...base,
    tripType: 'استقبال من المطار',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'القاهرة',
  });
  assert.match(arrivalErrors.pickupLocation || '', /اختر المطار/);

  const departureErrors = validateSectionB({
    ...base,
    tripType: 'توصيل إلى المطار',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'القاهرة',
  });
  assert.match(departureErrors.dropoffLocation || '', /اختر المطار/);

  const internalErrors = validateSectionB({
    ...base,
    tripType: 'انتقال داخلي',
    pickupLocation: 'الإسكندرية',
    dropoffLocation: 'مطار برج العرب الدولي',
  });
  assert.match(internalErrors.dropoffLocation || '', /اختر خدمة التوصيل/);
});
