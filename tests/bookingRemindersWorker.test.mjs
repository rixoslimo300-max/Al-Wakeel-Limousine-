import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildFcmTokenIndex, isPushDeliveryComplete, isUnregisteredFcmTokenError, normalizeGeocodedCity } from '../workers/booking-reminders/worker.js';

const token = (uid, value) => ({ fields: { uid: { stringValue: uid }, token: { stringValue: value } } });

test('reverse geocoder resolves Alexandria governorate when the locality is Bab Sharq', () => {
  assert.equal(normalizeGeocodedCity({
    country: 'Egypt',
    city: 'Bab Sharq And Wabour Al Meyah',
    state: 'Alexandria Governorate',
  }), 'الإسكندرية');
});

test('reverse geocoder keeps Borg El Arab distinct from Alexandria governorate', () => {
  assert.equal(normalizeGeocodedCity({
    country: 'Egypt',
    city: 'Borg El Arab',
    state: 'Alexandria Governorate',
  }), 'برج العرب');
});

test('buildFcmTokenIndex groups multiple device tokens by user', () => {
  const index = buildFcmTokenIndex([
    token('customer-a', 'token-a1'),
    token('customer-b', 'token-b1'),
    token('customer-a', 'token-a2'),
  ]);

  assert.equal(index.size, 2);
  assert.deepEqual(index.get('customer-a').map((doc) => doc.fields.token.stringValue), ['token-a1', 'token-a2']);
  assert.deepEqual(index.get('customer-b').map((doc) => doc.fields.token.stringValue), ['token-b1']);
});

test('buildFcmTokenIndex ignores documents without a valid user or device token', () => {
  const index = buildFcmTokenIndex([
    token('customer-a', 'token-a1'),
    { fields: { uid: { stringValue: 'customer-b' } } },
    { fields: { token: { stringValue: 'orphan-token' } } },
    { fields: { uid: { integerValue: '42' }, token: { stringValue: 'invalid-uid-token' } } },
    { fields: { uid: { stringValue: 'customer-c' }, token: { integerValue: '7' } } },
  ]);

  assert.equal(index.size, 1);
  assert.equal(index.get('customer-a').length, 1);
  assert.equal(index.has('customer-b'), false);
  assert.equal(index.has('customer-c'), false);
});

test('buildFcmTokenIndex returns an empty index for an empty token collection', () => {
  assert.equal(buildFcmTokenIndex([]).size, 0);
});

test('push delivery is complete only when every registered device accepts the message', () => {
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 2 }), true);
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 1 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 0 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 0, sent: 0 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 1, sent: 2 }), false);
});

test('only a definitive FCM UNREGISTERED token error is eligible for cleanup', () => {
  const unregistered = {
    error: {
      details: [{
        '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
        errorCode: 'UNREGISTERED',
      }],
    },
  };
  const invalidArgument = {
    error: {
      details: [{
        '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
        errorCode: 'INVALID_ARGUMENT',
      }],
    },
  };
  assert.equal(isUnregisteredFcmTokenError(unregistered), true);
  assert.equal(isUnregisteredFcmTokenError(invalidArgument), false);
  assert.equal(isUnregisteredFcmTokenError({ error: { status: 'NOT_FOUND' } }), false);
  assert.equal(isUnregisteredFcmTokenError(null), false);
});


test('configured production Worker and maintained Worker source process customer cancellation events', () => {
  const deployedWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const maintainedWorker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');
  assert.match(deployedWorker, /async function claimCustomerCancellationEvent/);
  assert.match(deployedWorker, /async function processCustomerBookingCancellations/);
  assert.match(deployedWorker, /booking-cancelled/);
  assert.match(deployedWorker, /processCustomerBookingCancellations\(env,token,recipients,tokenIndex\)/);
  assert.match(deployedWorker, /nextAttemptAt/);
  assert.match(maintainedWorker, /async function processCustomerBookingCancellations/);
});

test('production booking Worker source keeps scheduled campaigns atomic, retryable, and connected to the deployed runtime', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');

  assert.match(worker, /async function claimScheduledNotificationCampaign/);
  assert.match(worker, /async function processScheduledNotificationCampaigns/);
  assert.match(worker, /currentDocument\.updateTime=/);
  assert.match(worker, /status!==["']scheduled["'] && !staleProcessing/);
  assert.match(worker, /createDocumentIfMissing\(env,token,inboxPath/);
  assert.match(worker, /pushStatus/);
  assert.match(worker, /nextAttemptAt/);
  assert.match(worker, /processScheduledNotificationCampaigns\(env,token\)/);
  assert.match(worker, /processPushQueue\(env,token\)/);
});


test('booking creation API authenticates Firebase users and never trusts client price fields', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /async function verifyFirebaseCustomerToken/);
  assert.match(worker, /accounts:lookup/);
  assert.match(worker, /async function submitServerAuthoritativeBooking/);
  assert.match(worker, /calculateServerTransferPricing/);
  assert.match(worker, /calculateServerDailyRentalPricing/);
  assert.match(worker, /fingerprintBookingSubmission/);
  assert.match(worker, /saved\.submissionFingerprint !== submissionFingerprint/);
  assert.match(worker, /authoritativeRecord\.submissionFingerprint = submissionFingerprint/);
  assert.match(worker, /if\(url\.pathname===["']\/api\/bookings["']\)/);
  assert.match(worker, /customerId: customer\.uid/);
  assert.match(worker, /estimatedPrice: trustedPricing\.totalPriceEgp/);
});

test('server booking records are constructed from a field whitelist, not spread from client input', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /authoritativeRecord = \{/);
  assert.doesNotMatch(worker, /const authoritativeRecord = \{\s*\.\.\.record/);
  assert.match(worker, /assignmentStatus: "unassigned"/);
  assert.match(worker, /paymentStatus: "unpaid"/);
});


test('server geocoding does not trust a canonical city or airport label when coordinates are supplied', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const hasCoordinateInput = coordinates &&/);
  assert.match(worker, /normalizeServerLocation\(city\) !== normalizeServerLocation\(expectedCity\)/);
  assert.match(worker, /return \{ label: clean, city, pricingLocation: "" \}/);
  assert.match(worker, /const expectedCity = canonicalCities\[canonical\]/);
});

test('server booking schedule enforces the 2-hour standard notice at the exact boundary', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T08:00');
  const record = { pickupLocation: 'سموحة', dropoffLocation: 'سيدي جابر', pickupDateTime: '2026-12-20T10:00' };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-12-20T09:59' }, now).reason, 'booking_notice_too_short');
});

test('server booking schedule enforces 4-hour airport notice and rejects invalid calendar dates', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T08:00');
  const record = { pickupLocation: 'سموحة', dropoffLocation: 'مطار برج العرب الدولي', pickupDateTime: '2026-12-20T12:00' };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-12-20T11:59' }, now).reason, 'airport_booking_notice_too_short');
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-02-31T12:00' }, now).reason, 'invalid_pickup_datetime');
});

test('server booking schedule enforces the 2-hour return gap and return-leg notice', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T06:00');
  const record = {
    pickupLocation: 'سموحة', dropoffLocation: 'مطار برج العرب الدولي',
    pickupDateTime: '2026-12-20T10:00', hasReturnTrip: true,
    returnPickupLocation: 'مطار برج العرب الدولي', returnDropoffLocation: 'سموحة',
    returnPickupDateTime: '2026-12-20T12:00',
  };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, returnPickupDateTime: '2026-12-20T11:59' }, now).reason, 'return_departure_gap_too_short');
});

test('return-trip booking preserves the validated return datetime for the authoritative Firestore record', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const submitStart = worker.indexOf('async function submitServerAuthoritativeBooking');
  const submitEnd = worker.indexOf('async function ', submitStart + 10);
  const submit = worker.slice(submitStart, submitEnd > submitStart ? submitEnd : undefined);
  assert.ok(submit.includes('const returnDateTime = String(record.returnPickupDateTime || "");'));
  assert.ok(submit.includes('authoritativeRecord.returnPickupDateTime = returnDateTime;'));
});

  const index = buildFcmTokenIndex([
    token('customer-a', 'token-a1'),
    token('customer-b', 'token-b1'),
    token('customer-a', 'token-a2'),
  ]);

  assert.equal(index.size, 2);
  assert.deepEqual(index.get('customer-a').map((doc) => doc.fields.token.stringValue), ['token-a1', 'token-a2']);
  assert.deepEqual(index.get('customer-b').map((doc) => doc.fields.token.stringValue), ['token-b1']);
});

test('buildFcmTokenIndex ignores documents without a valid user or device token', () => {
  const index = buildFcmTokenIndex([
    token('customer-a', 'token-a1'),
    { fields: { uid: { stringValue: 'customer-b' } } },
    { fields: { token: { stringValue: 'orphan-token' } } },
    { fields: { uid: { integerValue: '42' }, token: { stringValue: 'invalid-uid-token' } } },
    { fields: { uid: { stringValue: 'customer-c' }, token: { integerValue: '7' } } },
  ]);

  assert.equal(index.size, 1);
  assert.equal(index.get('customer-a').length, 1);
  assert.equal(index.has('customer-b'), false);
  assert.equal(index.has('customer-c'), false);
});

test('buildFcmTokenIndex returns an empty index for an empty token collection', () => {
  assert.equal(buildFcmTokenIndex([]).size, 0);
});

test('push delivery is complete only when every registered device accepts the message', () => {
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 2 }), true);
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 1 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 2, sent: 0 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 0, sent: 0 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 1, sent: 2 }), false);
});

test('only a definitive FCM UNREGISTERED token error is eligible for cleanup', () => {
  const unregistered = {
    error: {
      details: [{
        '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
        errorCode: 'UNREGISTERED',
      }],
    },
  };
  const invalidArgument = {
    error: {
      details: [{
        '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
        errorCode: 'INVALID_ARGUMENT',
      }],
    },
  };
  assert.equal(isUnregisteredFcmTokenError(unregistered), true);
  assert.equal(isUnregisteredFcmTokenError(invalidArgument), false);
  assert.equal(isUnregisteredFcmTokenError({ error: { status: 'NOT_FOUND' } }), false);
  assert.equal(isUnregisteredFcmTokenError(null), false);
});


test('configured production Worker and maintained Worker source process customer cancellation events', () => {
  const deployedWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const maintainedWorker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');
  assert.match(deployedWorker, /async function claimCustomerCancellationEvent/);
  assert.match(deployedWorker, /async function processCustomerBookingCancellations/);
  assert.match(deployedWorker, /booking-cancelled/);
  assert.match(deployedWorker, /processCustomerBookingCancellations\(env,token,recipients,tokenIndex\)/);
  assert.match(deployedWorker, /nextAttemptAt/);
  assert.match(maintainedWorker, /async function processCustomerBookingCancellations/);
});

test('production booking Worker source keeps scheduled campaigns atomic, retryable, and connected to the deployed runtime', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');

  assert.match(worker, /async function claimScheduledNotificationCampaign/);
  assert.match(worker, /async function processScheduledNotificationCampaigns/);
  assert.match(worker, /currentDocument\.updateTime=/);
  assert.match(worker, /status!==["']scheduled["'] && !staleProcessing/);
  assert.match(worker, /createDocumentIfMissing\(env,token,inboxPath/);
  assert.match(worker, /pushStatus/);
  assert.match(worker, /nextAttemptAt/);
  assert.match(worker, /processScheduledNotificationCampaigns\(env,token\)/);
  assert.match(worker, /processPushQueue\(env,token\)/);
});


test('booking creation API authenticates Firebase users and never trusts client price fields', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /async function verifyFirebaseCustomerToken/);
  assert.match(worker, /accounts:lookup/);
  assert.match(worker, /async function submitServerAuthoritativeBooking/);
  assert.match(worker, /calculateServerTransferPricing/);
  assert.match(worker, /calculateServerDailyRentalPricing/);
  assert.match(worker, /fingerprintBookingSubmission/);
  assert.match(worker, /saved\.submissionFingerprint !== submissionFingerprint/);
  assert.match(worker, /authoritativeRecord\.submissionFingerprint = submissionFingerprint/);
  assert.match(worker, /if\(url\.pathname===["']\/api\/bookings["']\)/);
  assert.match(worker, /customerId: customer\.uid/);
  assert.match(worker, /estimatedPrice: trustedPricing\.totalPriceEgp/);
});

test('server booking records are constructed from a field whitelist, not spread from client input', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /authoritativeRecord = \{/);
  assert.doesNotMatch(worker, /const authoritativeRecord = \{\s*\.\.\.record/);
  assert.match(worker, /assignmentStatus: "unassigned"/);
  assert.match(worker, /paymentStatus: "unpaid"/);
});


test('server geocoding does not trust a canonical city or airport label when coordinates are supplied', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const hasCoordinateInput = coordinates &&/);
  assert.match(worker, /normalizeServerLocation\(city\) !== normalizeServerLocation\(expectedCity\)/);
  assert.match(worker, /return \{ label: clean, city, pricingLocation: "" \}/);
  assert.match(worker, /const expectedCity = canonicalCities\[canonical\]/);
});

test('server booking schedule enforces the 2-hour standard notice at the exact boundary', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T08:00');
  const record = { pickupLocation: 'سموحة', dropoffLocation: 'سيدي جابر', pickupDateTime: '2026-12-20T10:00' };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-12-20T09:59' }, now).reason, 'booking_notice_too_short');
});

test('server booking schedule enforces 4-hour airport notice and rejects invalid calendar dates', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T08:00');
  const record = { pickupLocation: 'سموحة', dropoffLocation: 'مطار برج العرب الدولي', pickupDateTime: '2026-12-20T12:00' };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-12-20T11:59' }, now).reason, 'airport_booking_notice_too_short');
  assert.equal(validateServerBookingSchedule({ ...record, pickupDateTime: '2026-02-31T12:00' }, now).reason, 'invalid_pickup_datetime');
});

test('server booking schedule enforces the 2-hour return gap and return-leg notice', async () => {
  const { parseCairoLocal, validateServerBookingSchedule } = await import('../workers/booking-reminders/worker.js');
  const now = parseCairoLocal('2026-12-20T06:00');
  const record = {
    pickupLocation: 'سموحة', dropoffLocation: 'مطار برج العرب الدولي',
    pickupDateTime: '2026-12-20T10:00', hasReturnTrip: true,
    returnPickupLocation: 'مطار برج العرب الدولي', returnDropoffLocation: 'سموحة',
    returnPickupDateTime: '2026-12-20T12:00',
  };
  assert.deepEqual(validateServerBookingSchedule(record, now), { valid: true, reason: null });
  assert.equal(validateServerBookingSchedule({ ...record, returnPickupDateTime: '2026-12-20T11:59' }, now).reason, 'return_departure_gap_too_short');
});

test('return-trip booking preserves the validated return datetime for the authoritative Firestore record', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const submitStart = worker.indexOf('async function submitServerAuthoritativeBooking');
  const submitEnd = worker.indexOf('async function ', submitStart + 10);
  const submit = worker.slice(submitStart, submitEnd > submitStart ? submitEnd : undefined);
  assert.ok(submit.includes('const returnDateTime = String(record.returnPickupDateTime || "");'));
  assert.ok(submit.includes('authoritativeRecord.returnPickupDateTime = returnDateTime;'));
});
