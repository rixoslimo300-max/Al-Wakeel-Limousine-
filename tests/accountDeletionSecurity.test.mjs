import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const worker = readFileSync(new URL('../workers/booking-reminders/worker.js', import.meta.url), 'utf8');
const client = readFileSync(new URL('../src/components/DeleteAccountButton.tsx', import.meta.url), 'utf8');

test('account deletion is exposed only through the dedicated Worker endpoint', () => {
  assert.match(worker, /url\\.pathname===["']\\/api\\/account\\/delete["']/);
  assert.match(worker, /async function handleAccountDelete\\(request, env\\)/);
});

test('account deletion enforces origin, POST, rate limit, and a verified bearer token', () => {
  const start = worker.indexOf('async function handleAccountDelete');
  const end = worker.indexOf('\\nasync function verifyFirebaseCustomerToken', start);
  const handler = worker.slice(start, end);
  assert.ok(handler.indexOf('strictOriginAllowed(origin)') < handler.indexOf('request.method !== "POST"'));
  assert.match(handler, /checkBookingRateLimit\\(request, env\\)/);
  assert.match(handler, /verifyFirebaseCustomerToken\\(idToken, env\\)/);
  assert.match(handler, /claims\\.sub !== uid/);
  assert.match(handler, /authAgeSeconds > 300/);
});

test('admin accounts and accounts with unfinished bookings cannot be deleted', () => {
  assert.match(worker, /adminUsers\\//);
  assert.match(worker, /\\["completed", "cancelled"\\]/);
  assert.match(worker, /active_bookings/);
});

test('deletion anonymizes historical bookings and removes customer-linked records', () => {
  assert.match(worker, /const personal = \\["customerId", "customerName", "customerPhone"/);
  assert.match(worker, /\\["fcmTokens", "uid"\\]/);
  assert.match(worker, /\\["pushQueue", "targetUid"\\]/);
  assert.match(worker, /\\["bookingCancellationEvents", "customerId"\\]/);
  assert.match(worker, /\\["addresses", "inbox"\\]/);
  assert.match(worker, /userPresence\\//);
});

test('the Firebase Auth identity is deleted after Firestore customer data is scrubbed', () => {
  const scrub = worker.indexOf('const personal =');
  const identityDelete = worker.indexOf('accounts:delete');
  assert.ok(scrub >= 0 && identityDelete > scrub);
  assert.match(worker, /signOut\\(auth\\)/);
});

test('the customer must confirm deletion and reauthenticate before calling the Worker', () => {
  assert.match(client, /setConfirming\\(true\\)/);
  assert.match(client, /reauthenticateWithPopup\\(user, googleProvider\\)/);
  assert.match(client, /user\\.getIdToken\\(true\\)/);
  assert.match(client, /\\/api\\/account\\/delete/);
});
