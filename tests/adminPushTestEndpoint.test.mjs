import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import worker, {
  decideAdminPushTestAccess,
  decideBookingPushTestAccess,
  validateFirebaseIdTokenClaims,
} from '../workers/booking-reminders/worker.js';

const PROJECT = 'demo-project';
const SUPER_ADMIN_UID = 'super-admin-uid';

const serviceAccount = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const idTokenKeys = await webcrypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const idTokenJwk = { ...(await webcrypto.subtle.exportKey('jwk', idTokenKeys.publicKey)), kid: 'test-kid', alg: 'RS256' };

const b64url = (value) => Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

async function signIdToken(claims) {
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid' }));
  const payload = b64url(JSON.stringify(claims));
  const signature = await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', idTokenKeys.privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${Buffer.from(new Uint8Array(signature)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')}`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
const baseClaims = (overrides = {}) => ({
  aud: PROJECT,
  iss: `https://securetoken.google.com/${PROJECT}`,
  sub: SUPER_ADMIN_UID,
  email: 'admin@example.com',
  email_verified: true,
  iat: nowSeconds() - 10,
  exp: nowSeconds() + 3000,
  ...overrides,
});

function stubFetch({ devices = [], adminDocument = null, fcmOk = true, booking = null, queue = [] } = {}) {
  const calls = { fcm: 0, queueQueries: 0 };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('service_accounts/v1/jwk')) {
      return new Response(JSON.stringify({ keys: [idTokenJwk] }), { status: 200 });
    }
    if (target === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'service-token' }), { status: 200 });
    }
    if (target.includes('/documents/adminUsers/')) {
      if (!adminDocument) return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      return new Response(JSON.stringify(adminDocument), { status: 200 });
    }
    if (target.includes(':runQuery')) {
      calls.queueQueries += 1;
      const query = JSON.parse(options.body || '{}');
      const collection = query?.structuredQuery?.from?.[0]?.collectionId;
      const rows = collection === 'pushQueue' ? queue : devices;
      return new Response(JSON.stringify(rows.map((document) => ({ document }))), { status: 200 });
    }
    if (target.includes('/documents/pushQueue/') && options.method === 'PATCH') {
      return new Response(JSON.stringify({ name: target }), { status: 200 });
    }
    if (target.includes('/documents/bookings/')) {
      if (!booking) return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
      return new Response(JSON.stringify(booking), { status: 200 });
    }
    if (target.includes('/messages:send')) {
      calls.fcm += 1;
      return fcmOk
        ? new Response(JSON.stringify({ name: 'projects/demo/messages/1' }), { status: 200 })
        : new Response(JSON.stringify({ error: { status: 'UNREGISTERED' } }), { status: 404 });
    }
    throw new Error(`unexpected fetch ${target}`);
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

const device = (uid, tokenValue) => ({
  name: `projects/${PROJECT}/databases/(default)/documents/fcmTokens/${uid}_x`,
  fields: { uid: { stringValue: uid }, token: { stringValue: tokenValue } },
});

function request(body = {}, headers = {}) {
  return new Request('https://worker.example/api/admin/push-test', {
    method: 'POST',
    headers: { Origin: 'https://al-wakeel-limousine.pages.dev', 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

const env = {
  FIREBASE_PROJECT_ID: PROJECT,
  // The Worker refuses to work without its database binding; a test env that
  // left it out used to fall back to "(default)" and hide the real failure.
  FIRESTORE_DATABASE_ID: '(default)',
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
    client_email: 'worker@demo.iam.gserviceaccount.com',
    private_key: serviceAccount.privateKey,
  }),
  SUPER_ADMIN_UID,
};

test('a missing or unsigned ID token is rejected with 401', async () => {
  const response = await worker.fetch(request(), env);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, 'missing_id_token');

  const stubbed = stubFetch();
  try {
    const bad = await worker.fetch(request({}, { Authorization: 'Bearer not-a-jwt' }), env);
    assert.equal(bad.status, 401);
  } finally {
    stubbed.restore();
  }
});

test('a signed-in customer who is not an admin gets 403 and sends nothing', async () => {
  const stubbed = stubFetch({ devices: [device('customer-uid', 'token-value-1')] });
  try {
    const idToken = await signIdToken(baseClaims({ sub: 'customer-uid', email: 'customer@example.com' }));
    const response = await worker.fetch(request({}, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, 'not_admin');
    assert.equal(stubbed.calls.fcm, 0, 'a non-admin must never reach FCM');
  } finally {
    stubbed.restore();
  }
});

test('the super admin gets an immediate FCM answer for their own devices only', async () => {
  const stubbed = stubFetch({ devices: [device(SUPER_ADMIN_UID, 'token-value-1')] });
  try {
    const idToken = await signIdToken(baseClaims());
    const response = await worker.fetch(request({}, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.devices, 1);
    assert.equal(body.accepted, 1);
    assert.equal(body.results[0].messageId, 'projects/demo/messages/1');
    assert.equal(stubbed.calls.fcm, 1);
  } finally {
    stubbed.restore();
  }
});

test('an unverified email or an unknown user id is refused', async () => {
  const stubbed = stubFetch({ devices: [device(SUPER_ADMIN_UID, 'token-value-1')] });
  try {
    const unverified = await signIdToken(baseClaims({ email_verified: false }));
    const response = await worker.fetch(request({}, { Authorization: `Bearer ${unverified}` }), env);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, 'email_unverified');
    assert.equal(stubbed.calls.fcm, 0);
  } finally {
    stubbed.restore();
  }

  assert.equal(decideAdminPushTestAccess({ uid: 'x', emailVerified: 'x@y.z', superAdminUid: SUPER_ADMIN_UID, adminDocument: null }), 'not_admin');
  assert.equal(decideAdminPushTestAccess({ uid: SUPER_ADMIN_UID, emailVerified: '', superAdminUid: SUPER_ADMIN_UID }), 'email_unverified');
  assert.equal(decideAdminPushTestAccess({
    uid: 'ops-uid',
    emailVerified: 'ops@example.com',
    superAdminUid: SUPER_ADMIN_UID,
    adminDocument: { fields: { active: { booleanValue: true }, email: { stringValue: 'ops@example.com' } } },
  }), 'allowed');
});

test('token claims must belong to this project and be current', () => {
  assert.equal(validateFirebaseIdTokenClaims(baseClaims(), PROJECT, nowSeconds()), '');
  assert.equal(validateFirebaseIdTokenClaims(baseClaims({ aud: 'other' }), PROJECT, nowSeconds()), 'wrong_audience');
  assert.equal(validateFirebaseIdTokenClaims(baseClaims({ iss: 'https://securetoken.google.com/other' }), PROJECT, nowSeconds()), 'wrong_issuer');
  assert.equal(validateFirebaseIdTokenClaims(baseClaims({ exp: nowSeconds() - 5 }), PROJECT, nowSeconds()), 'expired');
  assert.equal(validateFirebaseIdTokenClaims(baseClaims({ sub: '' }), PROJECT, nowSeconds()), 'missing_subject');
});


test('a booking id flushes only that booking\'s queued notification to its own customer', async () => {
  const booking = {
    name: `projects/${PROJECT}/databases/(default)/documents/bookings/booking-1`,
    fields: { customerId: { stringValue: 'customer-uid' } },
  };
  const queueItem = {
    updateTime: new Date().toISOString(),
    name: `projects/${PROJECT}/databases/(default)/documents/pushQueue/booking_status_booking-1`,
    fields: {
      targetUid: { stringValue: 'customer-uid' },
      bookingId: { stringValue: 'booking-1' },
      title: { stringValue: 'تم تحديث حالة الحجز' },
      body: { stringValue: 'حجزك قيد التنفيذ' },
      type: { stringValue: 'booking_status' },
      status: { stringValue: 'pending' },
      attempts: { integerValue: '0' },
    },
    updateTime: new Date().toISOString(),
  };
  const stubbed = stubFetch({ booking, queue: [queueItem], devices: [device('customer-uid', 'customer-token')] });
  try {
    const idToken = await signIdToken(baseClaims());
    const response = await worker.fetch(request({ bookingId: 'booking-1' }, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.flushed, true);
    assert.equal(stubbed.calls.fcm, 1, 'the queued item must be delivered immediately');
  } finally {
    stubbed.restore();
  }

  const refused = stubFetch({ booking });
  try {
    const idToken = await signIdToken(baseClaims({ sub: 'customer-uid', email: 'customer@example.com' }));
    const response = await worker.fetch(request({ bookingId: 'booking-1' }, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 403);
    assert.equal(refused.calls.fcm, 0);
  } finally {
    refused.restore();
  }

  const invalid = stubFetch({ booking });
  try {
    const idToken = await signIdToken(baseClaims());
    const response = await worker.fetch(request({ bookingId: '../etc/passwd' }, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 400);
    assert.equal(invalid.calls.fcm, 0);
  } finally {
    invalid.restore();
  }
});

const limitedAdminDocument = (permissions) => ({
  fields: {
    active: { booleanValue: true },
    email: { stringValue: 'ops@example.com' },
    permissions: { arrayValue: { values: permissions.map((value) => ({ stringValue: value })) } },
  },
});

test('flushing a booking queue needs booking access, not only an active admin record', async () => {
  const booking = {
    name: `projects/${PROJECT}/databases/(default)/documents/bookings/booking-1`,
    fields: { customerId: { stringValue: 'customer-uid' } },
  };
  const queueItem = {
    updateTime: new Date().toISOString(),
    name: `projects/${PROJECT}/databases/(default)/documents/pushQueue/booking_status_booking-1`,
    fields: {
      targetUid: { stringValue: 'customer-uid' },
      bookingId: { stringValue: 'booking-1' },
      title: { stringValue: 'تم تحديث حالة الحجز' },
      body: { stringValue: 'حجزك قيد التنفيذ' },
      type: { stringValue: 'booking_status' },
      status: { stringValue: 'pending' },
      attempts: { integerValue: '0' },
    },
  };

  // A manager whose permissions do not cover bookings cannot push a booking's queue.
  const refused = stubFetch({ booking, queue: [queueItem], devices: [device('customer-uid', 'customer-token')], adminDocument: limitedAdminDocument(['inbox.read']) });
  try {
    const idToken = await signIdToken(baseClaims({ sub: 'ops-uid', email: 'ops@example.com' }));
    const response = await worker.fetch(request({ bookingId: 'booking-1' }, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, 'missing_booking_permission');
    assert.equal(refused.calls.fcm, 0, 'an admin without booking access must never reach FCM');
  } finally {
    refused.restore();
  }

  // The same admin with bookings.read may flush it.
  const allowed = stubFetch({ booking, queue: [queueItem], devices: [device('customer-uid', 'customer-token')], adminDocument: limitedAdminDocument(['bookings.read']) });
  try {
    const idToken = await signIdToken(baseClaims({ sub: 'ops-uid', email: 'ops@example.com' }));
    const response = await worker.fetch(request({ bookingId: 'booking-1' }, { Authorization: `Bearer ${idToken}` }), env);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).flushed, true);
    assert.equal(allowed.calls.fcm, 1);
  } finally {
    allowed.restore();
  }

  // Without a bookingId the endpoint only pushes to the caller's own devices,
  // so the booking permission is not required.
  assert.equal(decideBookingPushTestAccess({
    uid: 'ops-uid', emailVerified: 'ops@example.com', superAdminUid: SUPER_ADMIN_UID,
    adminDocument: limitedAdminDocument(['inbox.read']), bookingId: '',
  }), 'allowed');
  assert.equal(decideBookingPushTestAccess({
    uid: 'ops-uid', emailVerified: 'ops@example.com', superAdminUid: SUPER_ADMIN_UID,
    adminDocument: limitedAdminDocument(['inbox.read']), bookingId: 'booking-1',
  }), 'missing_booking_permission');
  assert.equal(decideBookingPushTestAccess({
    uid: SUPER_ADMIN_UID, emailVerified: 'admin@example.com', superAdminUid: SUPER_ADMIN_UID,
    adminDocument: null, bookingId: 'booking-1',
  }), 'allowed');
});

test('a preview deployment origin cannot reach the admin push endpoint', async () => {
  const stubbed = stubFetch({ devices: [device(SUPER_ADMIN_UID, 'token-value-1')] });
  try {
    const idToken = await signIdToken(baseClaims());
    const previewRequest = new Request('https://worker.example/api/admin/push-test', {
      method: 'POST',
      headers: { Origin: 'https://feature-branch.al-wakeel-limousine.pages.dev', 'content-type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({}),
    });
    const response = await worker.fetch(previewRequest, env);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error, 'origin_not_allowed');
    assert.equal(stubbed.calls.fcm, 0);
  } finally {
    stubbed.restore();
  }
});
