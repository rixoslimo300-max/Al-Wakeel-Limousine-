import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildFcmTokenIndex, getFcmTokenDocumentPath, isPushDeliveryComplete, isUnregisteredFcmTokenError } from '../workers/al-wakeel-booking-reminders/worker.js';

const token = (uid, value) => ({ fields: { uid: { stringValue: uid }, token: { stringValue: value } } });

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
  const deployedWorker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');
  const legacyWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(deployedWorker, /async function claimCustomerCancellationEvent/);
  assert.match(deployedWorker, /async function processCustomerBookingCancellations/);
  assert.match(deployedWorker, /booking-cancelled/);
  assert.match(deployedWorker, /processCustomerBookingCancellations\(env,token,recipients\)/);
  assert.match(deployedWorker, /nextAttemptAt/);
  assert.match(legacyWorker, /async function processCustomerBookingCancellations/);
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

test('production Worker accepts only a complete delivery across all still-valid device tokens', () => {
  assert.equal(isPushDeliveryComplete({ targets: 3, sent: 3 }), true);
  assert.equal(isPushDeliveryComplete({ targets: 3, sent: 2 }), false);
  assert.equal(isPushDeliveryComplete({ targets: 0, sent: 0 }), false);
});

test('production Worker resolves only the matching fcmTokens Firestore document for cleanup', () => {
  const env = { FIREBASE_PROJECT_ID: 'project-a', FIRESTORE_DATABASE_ID: 'database-a' };
  assert.equal(
    getFcmTokenDocumentPath(env, { name: 'projects/project-a/databases/database-a/documents/fcmTokens/user_token_123' }),
    '/projects/project-a/databases/database-a/documents/fcmTokens/user_token_123'
  );
  assert.equal(
    getFcmTokenDocumentPath(env, { name: 'projects/project-b/databases/database-a/documents/fcmTokens/user_token_123' }),
    null
  );
  assert.equal(
    getFcmTokenDocumentPath(env, { name: 'projects/project-a/databases/database-a/documents/bookings/booking_123' }),
    null
  );
});

test('production Worker removes only definitive UNREGISTERED tokens and requires complete delivery before marking sent', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/al-wakeel-booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /response\.status === 404 && isUnregisteredFcmTokenError\(errorPayload\)/);
  assert.match(worker, /removeUnregisteredFcmToken\(env, accessToken, target, uid\)/);
  assert.match(worker, /validTargetCount: validTargets/);
  assert.match(worker, /isPushDeliveryComplete\(result\)/);
  assert.match(worker, /isPushDeliveryComplete\(delivery\)/);
  assert.match(worker, /isPushDeliveryComplete\(pushResult\)/);
  assert.match(worker, /pushNextAttemptAt/);
  assert.match(worker, /nextPushAttemptAt>Date\.now\(\)/);
  assert.match(worker, /Math\.min\(60,Math\.pow\(2,Math\.min\(attempts-1,6\)\)\)/);
  assert.match(worker, /response.status === 404 && isUnregisteredFcmTokenError\(responseBody\)/);
  assert.match(worker, /removeUnregisteredFcmToken\(env, token, target, uid\)/);
});
