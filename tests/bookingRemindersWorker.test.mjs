import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateKeyPairSync } from 'node:crypto';
import { ADMIN_CANCELLATION_SWEEP_HOURS, ADMIN_CANCELLATION_SWEEP_LIMIT, bookingOriginAllowed, strictOriginAllowed, bookingReceiptPushBody, alertAdminsAboutCancellation, createAlert, loadPricingRules, sweepUnnotifiedAdminCancellations, processCustomerBookingCancellations, resetPricingRulesCache, PRICING_RULES_TTL_MS, buildBookingScanPlan, buildFcmTokenIndex, checkBookingRateLimit, formatBookingReference, hasValidBookingConsent, isAirportBookingLocation, isPushDeliveryComplete, isUnregisteredFcmTokenError, normalizeGeocodedCity, decideScheduledCampaignSenderAccess, hasScheduledCampaignRecipient, runCustomerDirectoryBackfill, safeCustomerDirectoryMigrationError, safeFirestoreErrorDetail, safeCustomerDirectoryMigrationDetail } from '../workers/booking-reminders/worker.js';

const token = (uid, value) => ({ fields: { uid: { stringValue: uid }, token: { stringValue: value } } });

test("Firestore error details redact customer identifiers and contact data", () => {
  assert.equal(
    safeFirestoreErrorDetail("Invalid value at 'writes[0].update.name' for +201000000000 and private@example.com"),
    "Invalid value at 'writes[0].update.name' for <phone> and <email>"
  );
  assert.equal(
    safeFirestoreErrorDetail("Resource projects/test-project/databases/test-db/documents/customers/customer-12345 is invalid"),
    "Resource <firestore-document> is invalid"
  );
});

test("customer directory migration errors are reduced to safe diagnostic codes", () => {
  assert.equal(safeCustomerDirectoryMigrationError(new Error("Firestore REST 403: private project details")), "customer_directory_backfill_firestore_rest_403");
  assert.equal(
    safeCustomerDirectoryMigrationError(new Error("customer_directory_commit: Firestore REST 400: INVALID_ARGUMENT field=writes[0].update.name")),
    "customer_directory_commit_invalid_argument_writes_0_update_name"
  );
  assert.equal(
    safeCustomerDirectoryMigrationError(new Error("customer_directory_commit: Firestore REST 400: INVALID_ARGUMENT")),
    "customer_directory_commit_invalid_argument"
  );
  assert.equal(
    safeCustomerDirectoryMigrationError(new Error("customer_directory_list: Firestore REST 403: private details")),
    "customer_directory_list_firestore_rest_403"
  );
  assert.equal(safeCustomerDirectoryMigrationError(new Error("Google OAuth token exchange failed: 401: private token details")), "customer_directory_backfill_google_oauth_401");
  assert.equal(safeCustomerDirectoryMigrationError(new Error("firestore_database_id_missing")), "customer_directory_backfill_firestore_database_id_missing");
  assert.equal(safeCustomerDirectoryMigrationError(new Error("unexpected private data")), "customer_directory_backfill_failed");
});

test('customer directory backfill copies only approved fields and atomically advances its cursor', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    calls.push({ target, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null });
    if (target.includes('/documents/systemMigrations/customerDirectoryProfilesV1')) {
      return new Response('{}', { status: 404 });
    }
    if (target.includes('/documents/customers?')) {
      return new Response(JSON.stringify({
        documents: [{
          name: 'projects/test/databases/test/documents/customers/customer-1',
          fields: {
            displayName: { stringValue: 'Customer One' },
            phone: { stringValue: '+201000000000' },
            email: { stringValue: 'legacy-unverified@example.com' },
            updatedAt: { stringValue: '2026-12-01T10:00:00.000Z' },
            preferences: { mapValue: { fields: { passengers: { integerValue: '3' } } } }
          }
        }],
        nextPageToken: 'page-2'
      }), { status: 200 });
    }
    if (target.includes('/documents/systemMigrations?documentId=')) {
      return new Response('{}', { status: 200 });
    }
    if (target.endsWith('/documents:commit')) return new Response('{}', { status: 200 });
    throw new Error('Unexpected Firestore request: ' + target);
  };
  try {
    const result = await runCustomerDirectoryBackfill({
      FIREBASE_PROJECT_ID: 'test-project',
      FIRESTORE_DATABASE_ID: 'test-database'
    }, 'test-access-token');
    assert.deepEqual(result, { status: 'running', pass: 1, scanned: 1, copied: 1, pageSize: 1 });
    const commit = calls.find(call => call.target.endsWith('/documents:commit'));
    assert.ok(commit);
    assert.equal(commit.body.writes.length, 2);
    const profile = commit.body.writes[0];
    assert.match(profile.update.name, /^projects\/test-project\/databases\/test-database\/documents\/customerDirectoryProfiles\/customer-1$/);
    assert.equal(profile.update.name.startsWith("/"), false);
    assert.equal(profile.update.fields.displayName.stringValue, 'Customer One');
    assert.equal(profile.update.fields.phone.stringValue, '+201000000000');
    assert.equal('email' in profile.update.fields, false);
    assert.deepEqual(profile.updateMask.fieldPaths, ['displayName', 'phone', 'updatedAt']);
    const markerWrite = commit.body.writes[1];
    assert.equal(markerWrite.update.name, "projects/test-project/databases/test-database/documents/systemMigrations/customerDirectoryProfilesV1");
    assert.equal(markerWrite.update.name.startsWith("/"), false);
    const marker = markerWrite.update.fields;
    assert.equal(marker.nextPageToken.stringValue, 'page-2');
    assert.equal(marker.pass.integerValue, '1');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('customer directory commit failures expose only the Firestore status and field path', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.includes('/documents/systemMigrations/customerDirectoryProfilesV1')) {
      return new Response(JSON.stringify({
        fields: {
          status: { stringValue: 'running' },
          pass: { integerValue: '1' },
          nextPageToken: { stringValue: '' },
          scanned: { integerValue: '0' },
          copied: { integerValue: '0' }
        }
      }), { status: 200 });
    }
    if (target.includes('/documents/customers?')) {
      return new Response(JSON.stringify({
        documents: [{
          name: 'projects/test/databases/test/documents/customers/customer-1',
          fields: { displayName: { stringValue: 'Customer One' }, phone: { stringValue: '+201000000000' } }
        }]
      }), { status: 200 });
    }
    if (target.endsWith('/documents:commit')) {
      return new Response(JSON.stringify({
        error: {
          code: 400,
          status: 'INVALID_ARGUMENT',
          message: "Invalid value at 'writes[0].update.name' for +201000000000 and private@example.com",
          details: [{ fieldViolations: [{ field: 'writes[0].update.name', description: 'private details' }] }]
        }
      }), { status: 400 });
    }
    throw new Error('Unexpected Firestore request');
  };
  try {
    await assert.rejects(
      runCustomerDirectoryBackfill({ FIREBASE_PROJECT_ID: 'test-project', FIRESTORE_DATABASE_ID: 'test-database' }, 'test-access-token'),
      (error) => {
        assert.equal(
          safeCustomerDirectoryMigrationError(error),
          'customer_directory_commit_invalid_argument_writes_0_update_name'
        );
        assert.equal(error.message.includes('private@example.com'), false);
        assert.equal(error.message.includes('+201000000000'), false);
        assert.equal(
          safeCustomerDirectoryMigrationDetail(error),
          "Invalid value at 'writes[0].update.name' for <phone> and <email>"
        );
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('customer directory backfill completes only after the second reconciliation pass', async () => {
  const originalFetch = globalThis.fetch;
  let commitBody;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('/documents/systemMigrations/customerDirectoryProfilesV1')) {
      return new Response(JSON.stringify({
        fields: {
          status: { stringValue: 'running' },
          pass: { integerValue: '2' },
          nextPageToken: { stringValue: '' },
          scanned: { integerValue: '10' },
          copied: { integerValue: '10' }
        }
      }), { status: 200 });
    }
    if (target.includes('/documents/customers?')) {
      return new Response(JSON.stringify({ documents: [] }), { status: 200 });
    }
    if (target.endsWith('/documents:commit')) {
      commitBody = JSON.parse(options.body);
      return new Response('{}', { status: 200 });
    }
    throw new Error('Unexpected Firestore request: ' + target);
  };
  try {
    const result = await runCustomerDirectoryBackfill({
      FIREBASE_PROJECT_ID: 'test-project',
      FIRESTORE_DATABASE_ID: 'test-database'
    }, 'test-access-token');
    assert.deepEqual(result, { status: 'complete', pass: 2, scanned: 10, copied: 10, pageSize: 0 });
    assert.equal(commitBody.writes[0].update.name, "projects/test-project/databases/test-database/documents/systemMigrations/customerDirectoryProfilesV1");
    assert.equal(commitBody.writes[0].update.name.startsWith("/"), false);
    const marker = commitBody.writes[0].update.fields;
    assert.equal(marker.status.stringValue, 'complete');
    assert.ok(marker.completedAt.stringValue);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('booking consent versions stay synchronized between client and Worker and require explicit acknowledgement', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const api = readFileSync(join(process.cwd(), 'src/lib/bookingApi.ts'), 'utf8');
  const clientVersion = api.match(/BOOKING_CONSENT_VERSION = "([^"]+)"/)?.[1];
  const workerVersion = worker.match(/BOOKING_CONSENT_VERSION = "([^"]+)"/)?.[1];
  assert.ok(clientVersion);
  assert.equal(workerVersion, clientVersion);
  assert.equal(hasValidBookingConsent({ privacyConsentAccepted: true, privacyConsentVersion: clientVersion }), true);
  assert.equal(hasValidBookingConsent({ privacyConsentAccepted: false, privacyConsentVersion: clientVersion }), false);
  assert.equal(hasValidBookingConsent({ privacyConsentAccepted: true, privacyConsentVersion: "obsolete-version" }), false);
  assert.equal(hasValidBookingConsent({ privacyConsentVersion: clientVersion }), false);
  assert.equal(hasValidBookingConsent(null), false);
});

test('booking rate limiter keys unauthenticated traffic by Cloudflare client IP and fails closed without a binding', async () => {
  let received;
  const request = new Request('https://worker.example/api/bookings', { headers: { 'CF-Connecting-IP': '203.0.113.10' } });
  const allowed = await checkBookingRateLimit(request, {
    BOOKING_IP_LIMITER: { limit: async (input) => { received = input; return { success: true }; } },
  });
  assert.equal(allowed.allowed, true);
  assert.deepEqual(received, { key: 'ip:203.0.113.10' });

  const unavailable = await checkBookingRateLimit(request, {});
  assert.equal(unavailable.allowed, false);
  assert.equal(unavailable.response.status, 503);
});

test('booking rate limiter returns readable 429 responses with CORS and retry guidance', async () => {
  const origin = 'https://al-wakeel-limousine.pages.dev';
  const request = new Request('https://worker.example/api/bookings', {
    headers: { 'CF-Connecting-IP': '203.0.113.11', Origin: origin },
  });
  const blocked = await checkBookingRateLimit(request, {
    BOOKING_IP_LIMITER: { limit: async () => ({ success: false }) },
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.response.status, 429);
  assert.equal(blocked.response.headers.get('retry-after'), '60');
  assert.equal(blocked.response.headers.get('access-control-allow-origin'), origin);
  assert.equal(blocked.response.headers.get('vary'), 'Origin');
});

test('authenticated booking rate limiter keys by verified UID rather than shared IP', async () => {
  let received;
  const request = new Request('https://worker.example/api/bookings', { headers: { 'CF-Connecting-IP': '203.0.113.12' } });
  const allowed = await checkBookingRateLimit(request, {
    BOOKING_USER_LIMITER: { limit: async (input) => { received = input; return { success: true }; } },
  }, 'verified-user-123');
  assert.equal(allowed.allowed, true);
  assert.deepEqual(received, { key: 'uid:verified-user-123' });
});

test('booking rate limiter fails closed when Cloudflare client IP is absent', async () => {
  const request = new Request('https://worker.example/api/bookings');
  const result = await checkBookingRateLimit(request, {
    BOOKING_IP_LIMITER: { limit: async () => ({ success: true }) },
  });
  assert.equal(result.allowed, false);
  assert.equal(result.response.status, 503);
});
test('booking scan plan uses a short overlap cursor and only reminder-due trip windows', () => {
  const now = Date.parse('2026-12-11T12:00:00.000Z');
  const previous = '2026-12-11T11:58:00.000Z';
  const plan = buildBookingScanPlan(now, previous);
  assert.equal(plan.createdFrom, '2026-12-11T11:56:00.000Z');
  assert.equal(plan.createdTo, '2026-12-11T12:00:00.000Z');
  assert.deepEqual(plan.dueWindows, [
    { from: '2026-12-12T13:53', to: '2026-12-12T14:00' },
    { from: '2026-12-12T01:53', to: '2026-12-12T02:00' },
    { from: '2026-12-11T13:53', to: '2026-12-11T14:00' },
  ]);
  const firstRun = buildBookingScanPlan(now);
  assert.equal(firstRun.createdFrom, '2026-12-10T12:00:00.000Z');
});

test('lazy booking modal has a one-time reload guard and visible contact fallback', () => {
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  const boundary = readFileSync(join(process.cwd(), 'src/components/BookingModalErrorBoundary.tsx'), 'utf8');
  assert.ok(app.includes('<BookingModalErrorBoundary>'));
  assert.ok(app.includes('<Suspense'));
  assert.ok(app.includes('<BookingModalChunkReady>'));
  assert.ok(app.includes('<LazyBookingModal'));
  assert.ok(boundary.includes('BOOKING_CHUNK_RELOAD_KEY'));
  assert.ok(boundary.includes('window.location.reload()'));
  // The contact fallback dials and opens WhatsApp through the one canonical
  // contact module, so the numbers are never written twice.
  assert.ok(boundary.includes('COMPANY_TEL_HREF'));
  assert.ok(boundary.includes('COMPANY_WHATSAPP_URL'));
  const contact = readFileSync(join(process.cwd(), 'src/lib/companyContact.ts'), 'utf8');
  assert.ok(contact.includes("'+201000053774'"));
  assert.ok(contact.includes("'201000053774'"));
  assert.ok(boundary.includes('role="alert"'));
});
test('scheduled Worker no longer lists the entire bookings collection and limits cron frequency to protect Firestore free quota', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.doesNotMatch(worker, /listDocuments\(env,\s*token,\s*["']bookings["']\)/);
  assert.match(worker, /documents:runQuery/);
  assert.match(worker, /booking-scan-cursor/);
  const wrangler = readFileSync(join(process.cwd(), 'workers/booking-reminders/wrangler.toml'), 'utf8');
  assert.ok(wrangler.includes('crons = ["*/5 * * * *"]'));
  assert.match(worker, /op:\s*[\"']IN[\"']/);
});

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
  // NOT_FOUND means FCM has no such registration: also a dead token, not a
  // malformed message, so the device registration is removed instead of retried.
  assert.equal(isUnregisteredFcmTokenError({ error: { status: 'NOT_FOUND' } }), true);
  assert.equal(isUnregisteredFcmTokenError(null), false);
});


test('configured production Worker source processes customer cancellation events', () => {
  const deployedWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(deployedWorker, /async function claimCustomerCancellationEvent/);
  assert.match(deployedWorker, /async function processCustomerBookingCancellations/);
  assert.match(deployedWorker, /booking-cancelled/);
  assert.match(deployedWorker, /processCustomerBookingCancellations\(env,token,recipients,tokenIndex\)/);
  assert.match(deployedWorker, /nextAttemptAt/);
});

test('scheduled campaigns revalidate the sender active assignment and both required permissions at dispatch time', () => {
  const adminDocument = {
    fields: {
      active: { booleanValue: true },
      email: { stringValue: 'sender@example.com' },
      permissions: { arrayValue: { values: [
        { stringValue: 'messages.send' },
        { stringValue: 'members.read' },
      ] } },
    },
  };
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'manager-1', senderEmail: 'sender@example.com',
    superAdminUid: 'owner-1', adminDocument,
  }), 'allowed');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'owner-1', senderEmail: 'owner@example.com',
    superAdminUid: 'owner-1', adminDocument: null,
  }), 'allowed');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'manager-1', senderEmail: 'sender@example.com',
    superAdminUid: 'owner-1', adminDocument: { ...adminDocument, fields: { ...adminDocument.fields, active: { booleanValue: false } } },
  }), 'not_admin');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'manager-1', senderEmail: 'changed@example.com',
    superAdminUid: 'owner-1', adminDocument,
  }), 'not_admin');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'manager-1', senderEmail: 'sender@example.com',
    superAdminUid: 'owner-1', adminDocument: { fields: { ...adminDocument.fields, permissions: { arrayValue: { values: [{ stringValue: 'members.read' }] } } } },
  }), 'missing_messages_permission');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: 'manager-1', senderEmail: 'sender@example.com',
    superAdminUid: 'owner-1', adminDocument: { fields: { ...adminDocument.fields, permissions: { arrayValue: { values: [{ stringValue: 'messages.send' }] } } } },
  }), 'missing_members_permission');
  assert.equal(decideScheduledCampaignSenderAccess({
    senderUid: '', senderEmail: '', superAdminUid: 'owner-1', adminDocument: null,
  }), 'not_admin');
});

test('scheduled campaigns reject recipients without a matching customer profile document', () => {
  const customer = {
    name: 'projects/demo/databases/(default)/documents/customerDirectoryProfiles/customer-1',
    fields: { displayName: { stringValue: 'Customer One' } },
  };
  assert.equal(hasScheduledCampaignRecipient('customer-1', customer), true);
  assert.equal(hasScheduledCampaignRecipient('customer-2', customer), false);
  assert.equal(hasScheduledCampaignRecipient('customer-1', null), false);
  assert.equal(hasScheduledCampaignRecipient('../customer-1', customer), false);

  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const campaignStart = worker.indexOf('async function processScheduledNotificationCampaigns');
  const campaignEnd = worker.indexOf('async function claimCustomerCancellationEvent', campaignStart);
  const campaignCode = worker.slice(campaignStart, campaignEnd);
  assert.match(campaignCode, /decideScheduledCampaignSenderAccess/);
  assert.match(campaignCode, /sender_permission_revoked/);
  assert.match(campaignCode, /hasScheduledCampaignRecipient/);
  assert.match(campaignCode, /recipient_not_found/);
});

test('production booking Worker source keeps scheduled campaigns atomic, retryable, and connected to the deployed runtime', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');

  assert.match(worker, /async function claimScheduledNotificationCampaign/);
  assert.match(worker, /async function processScheduledNotificationCampaigns/);
  assert.match(worker, /currentDocument\.updateTime=/);
  assert.match(worker, /status!==["']scheduled["'] && !staleProcessing/);
  assert.match(worker, /createDocumentIfMissing\(env,token,inboxPath/);
  assert.match(worker, /pushStatus/);
  assert.match(worker, /nextAttemptAt/);
  assert.match(worker, /processScheduledNotificationCampaigns\(env,token(?:,tokenIndex)?\)/);
  assert.match(worker, /processPushQueue\(env,token(?:,tokenIndex)?\)/);
});


test('booking Worker requires and persists versioned privacy consent evidence', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /if \(!hasValidBookingConsent\(record\)\) return jsonResponse\(\{ error: "booking_consent_required" \}/);
  assert.match(worker, /privacyConsentAccepted: true/);
  assert.match(worker, /privacyConsentVersion: BOOKING_CONSENT_VERSION/);
  assert.match(worker, /privacyConsentRecordedAt: createdAt/);
  assert.match(worker, /privacyConsentVersion: String\(record\.privacyConsentVersion \|\| ""\)/);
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


test('server geocoding requires coordinates and exact reverse-geocoded airport POI identity', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /coordinates_required/);
  assert.match(worker, /verifiedAirportFromReverseFeature/);
  assert.match(worker, /osm_key/);
  assert.match(worker, /airport_identity_not_verified/);
  assert.match(worker, /requireResolvedEndpoints: true/);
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


test('reverse geocoder recognizes New Borg El Arab as the operational Borg El Arab area before governorate fallback', () => {
  assert.equal(normalizeGeocodedCity({ country: 'Egypt', city: 'New Borg El Arab', state: 'Alexandria Governorate' }), 'برج العرب');
  assert.equal(normalizeGeocodedCity({ country: 'Egypt', city: 'برج العرب الجديدة', state: 'محافظة الإسكندرية' }), 'برج العرب');
});

test('verified airport endpoint requires an exact known airport name and aeroway classification', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /Borg El Arab International Airport/);
  assert.match(worker, /osmKey === "aeroway"/);
  assert.match(worker, /verified_airport_poi/);
  assert.match(worker, /label_coordinate_identity_conflict/);
});


test('trusted booking resolver prices a confirmed city or a listed airport without coordinates', async () => {
 // The app prices these legs from the customer's own city and airport choices,
 // so the server must reach the same endpoint with no coordinates at all;
 // otherwise the customer sees one price and the booking records another.
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const noGeocoder = async () => { throw Error('unexpected geocoder call'); };
 const city = await resolveTrustedBookingLocation('الإسكندرية', undefined, noGeocoder);
 const airport = await resolveTrustedBookingLocation('مطار برج العرب الدولي', undefined, noGeocoder);
 const street = await resolveTrustedBookingLocation('شارع ١٠، سموحة', undefined, 'الإسكندرية', noGeocoder);
 const unknown = await resolveTrustedBookingLocation('الحي العاشر', undefined, '', noGeocoder);
 assert.equal(city.pricingEndpoint, 'الإسكندرية'); assert.equal(city.resolutionStatus, 'verified_city');
 assert.equal(airport.pricingEndpoint, 'مطار برج العرب الدولي'); assert.equal(airport.resolutionStatus, 'verified_airport_label');
 assert.equal(street.pricingEndpoint, 'الإسكندرية'); assert.equal(street.resolutionStatus, 'verified_city');
 assert.equal(unknown.pricingEndpoint, ''); assert.equal(unknown.resolutionStatus, 'coordinates_required');
});

test('a geocoder outage falls back to the confirmed city instead of an unpriced booking', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation(
  'شارع ١٠، سموحة',
  { latitude: 31.21, longitude: 29.94 },
  'الإسكندرية',
  async () => { throw Error('geocoder down'); },
 );
 assert.equal(resolved.pricingEndpoint, 'الإسكندرية');
});
test('trusted resolver maps Sporting coordinates to Alexandria after reverse geocoding', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation('نادي سبورتنج — شارع بورسعيد', { latitude: 31.215, longitude: 29.94 }, async () => ({
  ok: true, json: async () => ({ features: [{ properties: { country: 'Egypt', city: 'Bab Sharq', state: 'Alexandria Governorate', name: 'Sporting Club' } }] }),
 }));
 assert.equal(resolved.city, 'الإسكندرية'); assert.equal(resolved.pricingEndpoint, 'الإسكندرية');
 assert.equal(resolved.resolutionStatus, 'verified_reverse_geocode');
});
test('airport label cannot claim airport fare from city-level coordinates alone', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation('مطار برج العرب الدولي', { latitude: 31.2, longitude: 29.9 }, async () => ({
  ok: true, json: async () => ({ features: [{ properties: { country: 'Egypt', city: 'Alexandria', state: 'Alexandria Governorate', name: 'Residential Area', osm_key: 'place', osm_value: 'suburb' } }] }),
 }));
 assert.equal(resolved.pricingEndpoint, ''); assert.equal(resolved.resolutionStatus, 'airport_identity_not_verified');
});
test('exact Borg El Arab airport POI and aeroway class resolve the airport endpoint', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation('مطار برج العرب الدولي', { latitude: 30.9, longitude: 29.7 }, async () => ({
  ok: true, json: async () => ({ features: [{ properties: { country: 'Egypt', city: 'New Borg El Arab', name: 'Borg El Arab International Airport', osm_key: 'aeroway', osm_value: 'aerodrome' } }] }),
 }));
 assert.equal(resolved.pricingEndpoint, 'مطار برج العرب الدولي'); assert.equal(resolved.placeType, 'airport');
 assert.equal(resolved.resolutionStatus, 'verified_airport_poi');
});
test('airport label and different reverse-geocoded airport identity produce no pricing endpoint', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation('مطار برج العرب الدولي', { latitude: 30.9, longitude: 29.7 }, async () => ({
  ok: true, json: async () => ({ features: [{ properties: { country: 'Egypt', city: 'Cairo', name: 'Cairo International Airport', osm_key: 'aeroway', osm_value: 'aerodrome' } }] }),
 }));
 assert.equal(resolved.pricingEndpoint, ''); assert.equal(resolved.resolutionStatus, 'airport_identity_not_verified');
});


test('airport identity is not accepted when reverse geocoder country evidence is missing or non-Egyptian', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 for (const country of [undefined, 'Libya']) {
  const resolved = await resolveTrustedBookingLocation('مطار برج العرب الدولي', { latitude: 30.9, longitude: 29.7 }, async () => ({
   ok: true, json: async () => ({ features: [{ properties: {
    ...(country ? { country } : {}), name: 'Borg El Arab International Airport',
    osm_key: 'aeroway', osm_value: 'aerodrome',
   } }] }),
  }));
  assert.equal(resolved.pricingEndpoint, '');
 }
});

test('canonical city text that conflicts with reverse-geocoded coordinates cannot receive a fixed endpoint', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 const resolved = await resolveTrustedBookingLocation('الإسكندرية', { latitude: 30.0, longitude: 31.2 }, async () => ({
  ok: true, json: async () => ({ features: [{ properties: {
   country: 'Egypt', city: 'Cairo', state: 'Cairo Governorate',
  } }] }),
 }));
 assert.equal(resolved.pricingEndpoint, '');
 assert.equal(resolved.resolutionStatus, 'label_coordinate_city_conflict');
});


test('ordinary city endpoint is not trusted without explicit Egypt country evidence', async () => {
 const { resolveTrustedBookingLocation } = await import('../workers/booking-reminders/worker.js');
 for (const country of [undefined, 'Libya', 'Sudan']) {
  const resolved = await resolveTrustedBookingLocation('الإسكندرية', { latitude: 31.2, longitude: 29.9 }, async () => ({
   ok: true, json: async () => ({ features: [{ properties: {
    ...(country ? { country } : {}), city: 'Alexandria', state: 'Alexandria Governorate',
   } }] }),
  }));
  assert.equal(resolved.pricingEndpoint, '');
  assert.equal(resolved.resolutionStatus, 'country_not_verified_as_egypt');
 }
});


test('booking API rejects absent, null, and untrusted browser origins before rate limiting', async () => {
  const { checkBookingRateLimit } = await import('../workers/booking-reminders/worker.js');
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /return BOOKING_CORS_ORIGINS\.has\(origin\)/);
  assert.doesNotMatch(worker, /return !origin \|\| BOOKING_CORS_ORIGINS/);
  const request = new Request('https://worker.example/api/bookings', { headers: { 'CF-Connecting-IP': '203.0.113.9' } });
  const unavailable = await checkBookingRateLimit(request, {});
  assert.equal(unavailable.allowed, false);
  assert.equal(unavailable.response.status, 503);
});

test('booking API explicitly trusts the published origins and rejects unrelated ones', () => {
  assert.equal(bookingOriginAllowed('https://alwakeel-limousine.com'), true);
  assert.equal(bookingOriginAllowed('https://www.alwakeel-limousine.com'), true);
  assert.equal(bookingOriginAllowed('https://al-wakeel-limousine.pages.dev'), true);
  assert.equal(bookingOriginAllowed('https://preview.al-wakeel-limousine.pages.dev'), true);
  assert.equal(bookingOriginAllowed('https://untrusted.example'), false);
  // A booking write, an admin endpoint and an account deletion need the exact
  // production origins, so the custom domain must pass the strict check too.
  assert.equal(strictOriginAllowed('https://alwakeel-limousine.com'), true);
  assert.equal(strictOriginAllowed('https://www.alwakeel-limousine.com'), true);
  assert.equal(strictOriginAllowed('https://preview.al-wakeel-limousine.pages.dev'), false);
});

test('a failed admin push test cleans up an UNREGISTERED device token', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const testPath = worker.slice(worker.indexOf('async function processAdminPushTestRequests'), worker.indexOf('async function claimScheduledNotificationCampaign'));
  assert.match(testPath, /isUnregisteredFcmTokenError\(responseBody\)/);
  assert.match(testPath, /method: "DELETE"/);
});

test('push delivery gives up after a bounded number of attempts', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const MAX_PUSH_ATTEMPTS = 24;/);
  // The cap must be enforced on every retry path: customer queue, admin
  // notification (delivery miss and thrown error) and campaign recipients.
  assert.ok((worker.match(/MAX_PUSH_ATTEMPTS/g) || []).length >= 6, 'every retry path must check the attempt cap');
  assert.match(worker, /failureReason: strField\("push_delivery_unavailable"\)/);
  assert.match(worker, /pushStatus:strField\("failed"\)/);
});

test('booking API rejects the retired alternate production origin', () => {
  // wakeel-limousine.pages.dev is not this app's host and does not resolve.
  // The place-search worker already treats it as retired; the booking API must too.
  assert.equal(bookingOriginAllowed('https://wakeel-limousine.pages.dev'), false);
});

test('booking API preflight is checked against explicit trusted origins', async () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  // A booking write must use the exact-origin check: the preview wildcard is not
  // enough, because a preview hostname is not a trusted deployment.
  assert.match(worker, /if \(request\.method === "OPTIONS"\) \{\s*if \(!strictOriginAllowed\(origin\)\) return jsonResponse\(\{ error: "origin_not_allowed" \}, 403\);/);
  assert.match(worker, /if \(!strictOriginAllowed\(origin\)\) return jsonResponse\(\{ error: "origin_not_allowed" \}, 403\);/);
  assert.doesNotMatch(worker, /if \(!bookingOriginAllowed\(origin\)\) return jsonResponse\(\{ error: "origin_not_allowed" \}, 403\);/);
});


test('configured production Worker removes only definitively unregistered FCM token documents', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.equal(isUnregisteredFcmTokenError({ error: { details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] } }), true);
  assert.equal(isUnregisteredFcmTokenError({ error: { details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'INVALID_ARGUMENT' }] } }), false);
  assert.match(worker, /isUnregisteredFcmTokenError\(errorPayload\)/);
  assert.match(worker, /fcmTokens/);
  assert.match(worker, /method: "DELETE"/);
});

test('production Worker requires complete device delivery and throttles retryable admin push failures', () => {
  assert.equal(isPushDeliveryComplete({ targets: 3, sent: 3 }), true);
  assert.equal(isPushDeliveryComplete({ targets: 3, sent: 2 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 0, sent: 0 }), false);
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /pushNextAttemptAt/);
  assert.match(worker, /nextPushAttemptAt>Date.now\(\)/);
  assert.match(worker, /Math.min\(60,Math.pow\(2,Math.min\(attempts-1,6\)\)\)/);
});

test('booking scan cursor is held when any new-booking customer receipt recovery fails', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const recoveryStart = worker.indexOf('let receiptRecoveryComplete = true;');
  const recoveryEnd = worker.indexOf('await processPushQueue', recoveryStart);
  const recovery = worker.slice(recoveryStart, recoveryEnd);
  assert.ok(recoveryStart >= 0);
  assert.match(recovery, /receiptRecoveryComplete = false/);
  assert.match(worker, /if \(receiptRecoveryComplete\) \{\s*await saveBookingScanCursor/);
  assert.match(worker, /Booking scan cursor held because customer receipt recovery must be retried/);
});

test('scheduled Worker loads FCM tokens by recipient UID instead of scanning the full token collection', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /async function loadFcmTokensForUid/);
  assert.match(worker, /stringFieldFilter\("uid", "EQUAL", uid\)/);
  assert.match(worker, /const tokenIndex = new Map\(\)/);
  assert.doesNotMatch(worker, /listDocuments\(env,\s*(?:accessToken|token),\s*["']fcmTokens["']\)/);
  assert.match(worker, /await loadFcmTokensForUid\(env, accessToken, uid, tokenIndex\)/);
  assert.match(worker, /await loadFcmTokensForUid\(env, token, uid, tokenIndex\)/);
});

test('scheduled Worker queries only open operational documents instead of scanning collection history', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /async function queryDocumentsByStatuses/);
  assert.match(worker, /function booleanFieldFilter/);
  assert.match(worker, /processPushQueue\(env, accessToken, tokenIndex(?:,[^)]*)?\)[\s\S]*?queryDocumentsByStatuses\(env, accessToken, "pushQueue", \["pending", "processing"\]\)/);
  assert.match(worker, /processAdminPushTestRequests\(env, token, tokenIndex\)[\s\S]*?queryDocumentsByStatuses\(env, token, "adminPushTestRequests", \["pending", "processing"\]\)/);
  assert.match(worker, /queryDocumentsByStatuses\(env,token,"scheduledNotificationCampaigns",\["scheduled","processing"\]\)/);
  assert.match(worker, /queryDocumentsByStatuses\(env,token,"bookingCancellationEvents",\["pending","processing"\]\)/);
  assert.match(worker, /queryDocuments\(env,token,"adminUsers",booleanFieldFilter\("active","EQUAL",true\)\)/);
  for (const collection of ['pushQueue','adminPushTestRequests','scheduledNotificationCampaigns','bookingCancellationEvents','adminUsers']) {
    assert.doesNotMatch(worker, new RegExp(`listDocuments\\(env,\\s*(?:accessToken|token),\\s*["']${collection}["']\\)`));
  }
});

test('the admin new-booking alert carries the same order reference the customer sees', () => {
  assert.equal(formatBookingReference('3f2a9b1c-9d4e-4a7b-8c1d-2e3f4a5b6c7d'), '3F2A9B1C');
  assert.equal(formatBookingReference(''), '');
  assert.equal(formatBookingReference(null), '');
  assert.equal(formatBookingReference('ab-cd/ef-gh-ij'), 'ABCDEFGH');

  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /bookingAlertBody="رقم الطلب: "\+formatBookingReference\(id\)/);
  assert.doesNotMatch(worker, /bookingAlertBody=[^;]*\\\\n/, 'the alert body must use real newlines, not a literal backslash-n');
});

test('the health endpoint exposes the last successful reminders run', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /async function readBookingScanCursor\(env, token\)/);
  assert.match(worker, /documents\/workerState\/booking-scan-cursor/);
  assert.match(worker, /if\(url\.pathname==="\/health"\) return workerHealthResponse\(env\);/);
  assert.match(worker, /lastSuccessfulBookingScanAt/);
});

test('the cancellation alert to managers carries real line breaks', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const line = worker.split('\n').find((row) => row.includes('طلب الحجز رقم "+bookingId'));
  assert.ok(line, 'the cancellation alert body must exist');
  assert.doesNotMatch(line, /\\\\n/, 'the alert body must not contain a literal backslash-n');
  assert.match(line, /"\\n"/);
});

test('a daily rental records the same category id and the customer\'s own passenger count', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const daily = worker.slice(worker.indexOf('if (mode === "daily_rental")'), worker.indexOf('} else {\n    const categoryKey'));
  assert.match(daily, /vehicleCategoryId: categoryMeta\.sedan_comfort\.legacy/,
    'the daily rental must record the same category id the transfer path uses');
  assert.match(daily, /passengersCount: dailyPassengersCount/);
  assert.doesNotMatch(daily, /passengersCount: 4,/);
  assert.match(worker, /const dailyPassengersCount = Number\.isInteger\(requestedDailyPassengers\)/);
  assert.match(worker, /dailyPassengersCount > COMFORT_SEDAN_CAPACITY \? \{ requiresCapacityReview: true \}/);
  assert.match(worker, /const COMFORT_SEDAN_CAPACITY = 3;/);
  // The transfer path already records the legacy id for the same category.
  assert.match(worker, /vehicleCategoryId: category\.legacy,/);
});

test('every airport check recognises El Alamein by name, DBB and HEAL', () => {
  assert.equal(isAirportBookingLocation('مطار العلمين الدولي'), true);
  assert.equal(isAirportBookingLocation('DBB'), true);
  assert.equal(isAirportBookingLocation('HEAL'), true);
  assert.equal(isAirportBookingLocation('el-alamein-airport'), true);
  assert.equal(isAirportBookingLocation('الإسكندرية'), false);
  // The reverse-geocoder identity list must contain the same airport.
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /key: "el-alamein-airport"/);
  assert.match(worker, /"DBB", "HEAL"/);
  // One shared pattern instead of two different regexes.
  assert.match(worker, /const AIRPORT_LABEL_PATTERN = \/\(\?:مطار/);
  const labelCheck = worker.split('\n').find((line) => line.includes('labelLooksLikeAirport ='));
  assert.ok(labelCheck && labelCheck.includes('AIRPORT_LABEL_PATTERN'));
});

test('a preview deployment origin cannot submit a booking', async () => {
  const worker = (await import('../workers/booking-reminders/worker.js')).default;
  const body = JSON.stringify({ trip: {}, customer: {} });
  const previewOrigin = 'https://some-branch.al-wakeel-limousine.pages.dev';
  const previewRequest = new Request('https://worker.example/api/bookings', {
    method: 'POST',
    headers: { Origin: previewOrigin, 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.20' },
    body,
  });
  const response = await worker.fetch(previewRequest, {});
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'origin_not_allowed');

  assert.equal(strictOriginAllowed(previewOrigin), false);
  assert.equal(strictOriginAllowed('https://al-wakeel-limousine.pages.dev'), true);
  assert.equal(strictOriginAllowed('http://localhost:5173'), true);
  // The public-read helper keeps the preview wildcard; the strict one does not.
  assert.equal(bookingOriginAllowed(previewOrigin), true);
});

test('pricing rules are read once per isolate minute and the result never changes', async () => {
  resetPricingRulesCache();
  assert.equal(PRICING_RULES_TTL_MS, 60_000);
  let reads = 0;
  const pricingDoc = {
    name: 'projects/demo-project/databases/(default)/documents/pricingRules/route-alex-cairo',
    fields: {
      id: { stringValue: 'route-alex-cairo' },
      from: { stringValue: 'alexandria' },
      to: { stringValue: 'cairo' },
      sedan: { integerValue: '1850' },
    },
  };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    }
    if (target.includes('/documents/pricingRules')) {
      reads += 1;
      return new Response(JSON.stringify({ documents: [pricingDoc] }), { status: 200 });
    }
    throw new Error(`unexpected fetch ${target}`);
  };
  const signingKey = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const workerEnv = {
    FIREBASE_PROJECT_ID: 'demo-project',
    FIRESTORE_DATABASE_ID: '(default)',
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      client_email: 'worker@demo.iam.gserviceaccount.com',
      private_key: signingKey.privateKey,
    }),
  };
  const t0 = 1_800_000_000_000;
  try {
    const first = await loadPricingRules(workerEnv, 'service-token', t0);
    const second = await loadPricingRules(workerEnv, 'service-token', t0 + 30_000);
    assert.equal(reads, 1, 'a second booking inside the minute must not read Firestore again');
    assert.deepEqual(second, first, 'the cached rules must price exactly like a fresh read');

    const third = await loadPricingRules(workerEnv, 'service-token', t0 + 61_000);
    assert.equal(reads, 2, 'the cache must expire after its TTL');
    assert.deepEqual(third, first);

    // A failed refresh keeps pricing on the last known rules instead of failing the booking.
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 });
    const fourth = await loadPricingRules(workerEnv, 'service-token', t0 + 200_000);
    assert.deepEqual(fourth, first);
  } finally {
    globalThis.fetch = original;
    resetPricingRulesCache();
  }
});

test('a token FCM no longer knows is removed, whether it says UNREGISTERED or NOT_FOUND', () => {
  const fcmDetail = (errorCode) => ({
    error: { details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode }] },
  });
  assert.equal(isUnregisteredFcmTokenError(fcmDetail('UNREGISTERED')), true);
  assert.equal(isUnregisteredFcmTokenError(fcmDetail('NOT_FOUND')), true);
  assert.equal(isUnregisteredFcmTokenError({ error: { status: 'NOT_FOUND', message: 'Requested entity was not found.' } }), true);
  // A malformed message is not a dead device: the token must survive.
  assert.equal(isUnregisteredFcmTokenError(fcmDetail('INVALID_ARGUMENT')), false);
  assert.equal(isUnregisteredFcmTokenError({ error: { status: 'PERMISSION_DENIED' } }), false);
  assert.equal(isUnregisteredFcmTokenError(null), false);
});

test('every notification link opens a route without a redirect', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  // Cloudflare Pages answers /admin and /my-bookings with a 308 to the trailing
  // slash form, so a notification link must carry the slash itself.
  assert.ok(worker.includes('"/my-bookings/"'), 'the booking link must end with a slash');
  assert.ok(worker.includes('"/admin/"'), 'the admin link must end with a slash');
  assert.doesNotMatch(worker, /url:\s*"\/admin"/);
  assert.doesNotMatch(worker, /url:\s*"\/my-bookings"/);
  assert.doesNotMatch(worker, /url:get\("targetRoute"\)==="my-bookings"\?"\/my-bookings"/);
});

test('a booking push carries a reference, never the route or the customer', () => {
  const pushBody = bookingReceiptPushBody('bk_1234567890abcdef');
  assert.match(pushBody, /#bk_12345/);
  assert.ok(pushBody.length <= 180);
  // The sentence the inbox keeps must not be reused for the device push.
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const pushBody=bookingReceiptPushBody\(bookingId\)/);
  assert.match(worker, /body:strField\(pushBody\)/);
  const queueStart = worker.indexOf('await createDocumentIfMissing(env,token,queuePath,{');
  assert.ok(queueStart > 0, 'the queue write must exist');
  const queueWrite = worker.slice(queueStart, queueStart + 400);
  assert.doesNotMatch(queueWrite, /body:strField\(body\)/, 'the queue item must not carry the full inbox sentence');
});

function adminAlertStub({ tokens = [], fcmStatus = 200 } = {}) {
  const calls = { alertWrites: 0, patches: [], fcm: 0 };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    }
    if (target.includes('adminNotifications?documentId=') && options.method === 'POST') {
      calls.alertWrites += 1;
      return new Response(JSON.stringify({ name: target, updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/') && options.method === 'PATCH') {
      calls.patches.push(JSON.parse(options.body || '{}'));
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/')) {
      return new Response(JSON.stringify({ updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    }
    if (target.includes('/documents/fcmTokens') && !target.includes('runQuery')) {
      return new Response(JSON.stringify({ documents: tokens }), { status: 200 });
    }
    if (target.includes(':runQuery')) {
      const query = JSON.parse(options.body || '{}');
      const collection = query?.structuredQuery?.from?.[0]?.collectionId;
      const rows = collection === 'fcmTokens' ? tokens : [];
      return new Response(JSON.stringify(rows.map((document) => ({ document }))), { status: 200 });
    }
    if (target.includes('/messages:send')) {
      calls.fcm += 1;
      return new Response(JSON.stringify({ name: 'projects/demo/messages/1' }), { status: fcmStatus });
    }
    if (target.includes('/documents/bookingCancellationEvents/') && options.method === 'PATCH') {
      calls.patches.push(JSON.parse(options.body || '{}'));
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    throw new Error(`unexpected fetch ${target}`);
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const workerEnvForAlerts = () => ({
  FIREBASE_PROJECT_ID: 'demo-project',
  // The Worker now requires its database binding instead of falling back to
  // "(default)"; the tests state it so a missing one fails loudly.
  FIRESTORE_DATABASE_ID: '(default)',
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
    client_email: 'worker@demo.iam.gserviceaccount.com',
    private_key: generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey,
  }),
});

const fcmTokenDoc = (uid) => ({
  name: `projects/demo-project/databases/(default)/documents/fcmTokens/${uid}_abc`,
  fields: { uid: { stringValue: uid }, token: { stringValue: 'device-token' } },
});

test('an admin alert with no registered device is recorded as no_device, not retried forever', async () => {
  const stub = adminAlertStub({ tokens: [] });
  try {
    const result = await createAlert(workerEnvForAlerts(), 'service-token', 'admin-uid-1', 'booking-1', 'booking-cancelled', 'إلغاء طلب حجز', 'نص', undefined);
    assert.equal(result.pushSent, false);
    assert.equal(result.noDevice, true);
    const patch = stub.calls.patches.at(-1);
    assert.equal(patch.fields.pushStatus.stringValue, 'no_device');
    assert.equal(patch.fields.pushFailureReason.stringValue, 'no_registered_device');
    assert.equal(patch.fields.pushNextAttemptAt, undefined, 'a missing device must not schedule another attempt');
    assert.equal(stub.calls.fcm, 0);
  } finally {
    stub.restore();
  }
});

test('an admin alert with a registered device is sent and recorded as sent', async () => {
  const stub = adminAlertStub({ tokens: [fcmTokenDoc('admin-uid-1')] });
  try {
    const result = await createAlert(workerEnvForAlerts(), 'service-token', 'admin-uid-1', 'booking-1', 'booking-cancelled', 'إلغاء طلب حجز', 'نص', undefined);
    assert.equal(result.pushSent, true);
    const patch = stub.calls.patches.at(-1);
    assert.equal(patch.fields.pushStatus.stringValue, 'sent');
    assert.equal(stub.calls.fcm, 1);
  } finally {
    stub.restore();
  }
});

test('one admin whose alert write fails does not stop the other admins from being told', async () => {
  const original = globalThis.fetch;
  const written = [];
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    if (target.includes('adminNotifications?documentId=') && options.method === 'POST') {
      const body = JSON.parse(options.body || '{}');
      const adminUid = body.fields.adminUid.stringValue;
      if (adminUid === 'admin-broken') return new Response(JSON.stringify({ error: { status: 'INTERNAL' } }), { status: 500 });
      written.push(adminUid);
      return new Response(JSON.stringify({ name: target, updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    }
    if (target.includes('bookingCancellationEvents') && options.method === 'PATCH') {
      written.push('event-patch:' + (JSON.parse(options.body || '{}').fields.status?.stringValue || ''));
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/')) return new Response(JSON.stringify({ updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    if (target.includes(':runQuery')) {
      const query = JSON.parse(options.body || '{}');
      if (query?.structuredQuery?.from?.[0]?.collectionId === 'bookingCancellationEvents') {
        return new Response(JSON.stringify([{ document: {
          name: 'projects/demo-project/databases/(default)/documents/bookingCancellationEvents/booking-1',
          updateTime: new Date().toISOString(),
          fields: { status: { stringValue: 'pending' }, bookingId: { stringValue: 'booking-1' }, customerName: { stringValue: 'عميل' } },
        } }]), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (target.includes('/messages:send')) return new Response(JSON.stringify({ name: 'projects/demo/messages/1' }), { status: 200 });
    throw new Error(`unexpected fetch ${target}`);
  };
  try {
    await processCustomerBookingCancellations(workerEnvForAlerts(), 'service-token', ['admin-broken', 'admin-ok'], undefined);
    assert.ok(written.includes('admin-ok'), 'the healthy admin must still be alerted');
    assert.ok(written.includes('event-patch:processed'), 'the event must be closed, not left pending for one bad admin');
  } finally {
    globalThis.fetch = original;
  }
});

test('a panel cancellation reaches every active admin on every registered device', async () => {
  const original = globalThis.fetch;
  const alertWrites = [];
  const fcmSends = [];
  const patches = [];
  const adminDocs = [
    { name: 'projects/demo-project/databases/(default)/documents/adminUsers/admin-1', fields: { active: { booleanValue: true } } },
    { name: 'projects/demo-project/databases/(default)/documents/adminUsers/admin-2', fields: { active: { booleanValue: true } } },
    { name: 'projects/demo-project/databases/(default)/documents/adminUsers/admin-off', fields: { active: { booleanValue: false } } },
  ];
  const tokensByUid = {
    'admin-1': [
      { name: 'projects/demo-project/databases/(default)/documents/fcmTokens/admin-1_a', fields: { uid: { stringValue: 'admin-1' }, token: { stringValue: 'phone' } } },
      { name: 'projects/demo-project/databases/(default)/documents/fcmTokens/admin-1_b', fields: { uid: { stringValue: 'admin-1' }, token: { stringValue: 'tablet' } } },
    ],
    'admin-2': [],
  };
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    if (target.includes('adminNotifications?documentId=') && options.method === 'POST') {
      const fields = JSON.parse(options.body || '{}').fields;
      alertWrites.push(fields.adminUid.stringValue);
      return new Response(JSON.stringify({ name: target, updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/') && options.method === 'PATCH') {
      patches.push(JSON.parse(options.body || '{}').fields);
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/')) return new Response(JSON.stringify({ updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    if (target.includes(':runQuery')) {
      const query = JSON.parse(options.body || '{}');
      const collection = query?.structuredQuery?.from?.[0]?.collectionId;
      if (collection === 'adminUsers') return new Response(JSON.stringify(adminDocs.map((document) => ({ document }))), { status: 200 });
      const uid = query?.structuredQuery?.where?.fieldFilter?.value?.stringValue
        || query?.structuredQuery?.where?.compositeFilter?.filters?.[0]?.fieldFilter?.value?.stringValue;
      const rows = tokensByUid[uid] || [];
      return new Response(JSON.stringify(rows.map((document) => ({ document }))), { status: 200 });
    }
    if (target.includes('/messages:send')) {
      const sent = JSON.parse(options.body || '{}');
      fcmSends.push(sent.message.token);
      return new Response(JSON.stringify({ name: 'projects/demo/messages/' + fcmSends.length }), { status: 200 });
    }
    throw new Error(`unexpected fetch ${target}`);
  };
  try {
    const result = await alertAdminsAboutCancellation(
      { ...workerEnvForAlerts(), SUPER_ADMIN_UID: 'super-1' },
      'service-token',
      'bk_1234567890',
      { fields: { pickupLocation: { stringValue: 'الإسكندرية' }, dropoffLocation: { stringValue: 'مطار برج العرب' }, pickupDateTime: { stringValue: '2026-12-21T10:00' } } },
    );
    // admin-1, admin-2 and the super admin; the inactive admin gets nothing.
    assert.deepEqual(alertWrites.sort(), ['admin-1', 'admin-2', 'super-1']);
    // admin-1 has two devices and both are pushed.
    assert.deepEqual(fcmSends.sort(), ['phone', 'tablet']);
    assert.equal(result.admins, 3);
    const sentPatch = patches.find((fields) => fields.pushStatus?.stringValue === 'sent');
    assert.ok(sentPatch, 'the delivered alert records its state');
    assert.equal(sentPatch.pushMessageIds.arrayValue.values.length, 2, 'both FCM message ids are kept as proof');
    assert.match(sentPatch.pushMessageIds.arrayValue.values[0].stringValue, /^projects\/demo\/messages\//);
    const noDevice = patches.find((fields) => fields.pushStatus?.stringValue === 'no_device');
    assert.ok(noDevice, 'an admin with no device is recorded as no_device');
  } finally {
    globalThis.fetch = original;
  }
});

test('the panel cancellation path asks for admin alerts only when the booking is cancelled', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const cancelled = String\(val\(booking\.data, "status"\) \|\| ""\) === "cancelled";/);
  assert.match(worker, /alertAdminsAboutCancellation\(env, token, bookingId, booking\.data\)/);
  assert.match(worker, /adminAlerts \? \{ adminAlerts \} : \{\}/);
});

test('the cancellation sweep alerts once, marks the booking, and never repeats', async () => {
  const original = globalThis.fetch;
  const bookingPatches = [];
  const alertWrites = [];
  let sweepQuery = null;
  let sweepRows = null;
  const cancelled = (id, marked) => ({
    name: `projects/demo-project/databases/(default)/documents/bookings/${id}`,
    fields: {
      status: { stringValue: 'cancelled' },
      updatedAt: { stringValue: new Date().toISOString() },
      pickupLocation: { stringValue: 'الإسكندرية' },
      dropoffLocation: { stringValue: 'مطار القاهرة' },
      ...(marked ? { adminCancellationAlertedAt: { stringValue: new Date().toISOString() } } : {}),
    },
  });
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    if (target.includes(':runQuery')) {
      const query = JSON.parse(options.body || '{}');
      const collection = query?.structuredQuery?.from?.[0]?.collectionId;
      if (collection === 'bookings') {
        sweepQuery = query.structuredQuery;
        if (!sweepRows) {
          // First pass: one unmarked cancellation, one already marked, and one
          // booking that was updated but is not cancelled.
          sweepRows = [
            { document: cancelled('bk-new', false) },
            { document: cancelled('bk-done', true) },
            { document: { name: 'projects/demo-project/databases/(default)/documents/bookings/bk-live', fields: { status: { stringValue: 'confirmed' }, updatedAt: { stringValue: new Date().toISOString() } } } },
          ];
        }
        return new Response(JSON.stringify(sweepRows), { status: 200 });
      }
      if (collection === 'adminUsers') {
        return new Response(JSON.stringify([{ document: { name: 'projects/demo-project/databases/(default)/documents/adminUsers/admin-1', fields: { active: { booleanValue: true } } } }]), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (target.includes('/documents/bookings/') && options.method === 'PATCH') {
      bookingPatches.push({ target, fields: JSON.parse(options.body || '{}').fields });
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    if (target.includes('adminNotifications?documentId=') && options.method === 'POST') {
      alertWrites.push(JSON.parse(options.body || '{}').fields.adminUid.stringValue);
      return new Response(JSON.stringify({ name: target, updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    }
    if (target.includes('/documents/adminNotifications/')) return new Response(JSON.stringify({ updateTime: new Date().toISOString(), fields: {} }), { status: 200 });
    if (target.includes('/messages:send')) return new Response(JSON.stringify({ name: 'projects/demo/messages/9' }), { status: 200 });
    throw new Error(`unexpected fetch ${target}`);
  };
  try {
    const result = await sweepUnnotifiedAdminCancellations({ ...workerEnvForAlerts(), SUPER_ADMIN_UID: 'super-1' }, 'service-token', undefined, Date.now());
    assert.equal(result.scanned, 3);
    assert.equal(result.alerted, 1);
    assert.equal(result.skipped, 2);
    // Only the unmarked booking is alerted and marked.
    assert.deepEqual(alertWrites.sort(), ['admin-1', 'super-1']);
    assert.equal(bookingPatches.length, 1);
    assert.match(bookingPatches[0].target, /bookings\/bk-new/);
    assert.ok(bookingPatches[0].fields.adminCancellationAlertedAt.stringValue);
    // The query stays bounded and needs no composite index: one range filter on
    // the single field the database already indexes, plus a document limit.
    assert.equal(sweepQuery.limit, ADMIN_CANCELLATION_SWEEP_LIMIT);
    assert.equal(ADMIN_CANCELLATION_SWEEP_HOURS, 48);
    assert.equal(sweepQuery.where.fieldFilter.field.fieldPath, 'updatedAt');
    assert.equal(sweepQuery.where.fieldFilter.op, 'GREATER_THAN_OR_EQUAL');

    // Second pass sees only the booking that now carries the marker: no alert,
    // no second marker write.
    sweepRows = [{ document: cancelled('bk-new', true) }];
    bookingPatches.length = 0;
    alertWrites.length = 0;
    const second = await sweepUnnotifiedAdminCancellations({ ...workerEnvForAlerts(), SUPER_ADMIN_UID: 'super-1' }, 'service-token', undefined, Date.now());
    assert.equal(second.scanned, 1);
    assert.equal(second.alerted, 0);
    assert.equal(second.skipped, 1);
    assert.equal(alertWrites.length, 0, 'a marked cancellation must never alert twice');
    assert.equal(bookingPatches.length, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test('scheduled worker runs expose starts and rethrow failures for monitoring', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /console\.log\("Booking reminder scheduled run started"/);
  assert.match(worker, /console\.error\("Booking reminder scheduled run failed"[\s\S]*?throw error;/);
});

test('the sweep is wired into the scheduled run and needs no composite index', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /await sweepUnnotifiedAdminCancellations\(env,token,tokenIndex\)/);
  // The CI service account cannot create Firestore indexes, so the sweep must
  // stay on a single-field range query and filter status in code.
  assert.doesNotMatch(worker, /stringFieldFilter\("status", "EQUAL", "cancelled"\)/);
  assert.match(worker, /stringFieldFilter\("updatedAt", "GREATER_THAN_OR_EQUAL", sinceIso\)/);
  const firebaseConfig = JSON.parse(readFileSync(join(process.cwd(), 'firebase.json'), 'utf8'));
  assert.equal(firebaseConfig.firestore[0].indexes, undefined, 'no indexes file is configured');
});
