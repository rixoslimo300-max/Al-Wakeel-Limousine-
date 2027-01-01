import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildAssignmentNotificationPayload,
  buildBookingStatusNotificationPayload,
  buildDeterministicOperationalNotificationId,
  deduplicateAndSortNotifications,
  hashStringCompact,
  isValidFirestoreId,
  resolveNotificationType,
  sanitizeFirestoreId,
  validateNotificationDraft,
} from '../src/lib/notifications';
import { describePushFailure, needsIosInstallGuidance, shouldOpenPushOnboarding } from '../src/lib/pushOnboarding';
import { buildPushSafeBody } from '../src/lib/notifications';
import type { UserNotification } from '../src/types';


test('builds deterministic booking status payloads bounded to Firestore schema limits', () => {
  const payload = buildBookingStatusNotificationPayload({
    booking: {
      id: 'booking_1234567890',
      customerId: 'uid-user-1',
      pickupLocation: 'الإسكندرية',
      dropoffLocation: 'مطار برج العرب الدولي',
      finalAgreedPrice: 950,
    },
    nextStatus: 'quote_provided',
    senderUid: 'admin-uid-1',
    createdAt: '2026-12-02T10:00:00.000Z',
  });

  assert.equal(payload.type, 'booking_status');
  assert.equal(payload.category, 'booking');
  assert.equal(payload.bookingId, 'booking_1234567890');
  assert.equal(payload.targetRoute, 'my-bookings');
  assert.equal(payload.isRead, false);
  assert.equal(payload.readAt, null);
  assert.ok(payload.title.length > 0 && payload.title.length <= 120);
  assert.ok(payload.body.length > 0 && payload.body.length <= 2000);
  assert.ok(payload.body.includes('950'));
  assert.equal(payload.dedupeKey, 'booking:booking_1234567890:status:quote_provided:950');
});

test('keeps internal vehicle and driver details out of customer assignment notifications', () => {
  const payload = buildAssignmentNotificationPayload({
    booking: {
      id: 'booking_abc999',
      customerId: 'uid-user-2',
      pickupLocation: 'القاهرة',
      dropoffLocation: 'الساحل الشمالي',
    },
    vehicleModel: 'Kia Sportage',
    driverName: 'أحمد محمد',
    finalPrice: 2400,
    priceNotes: 'الالتزام بالموعد المحدد',
    senderUid: 'admin-uid-1',
    createdAt: '2026-12-02T11:00:00.000Z',
  });

  assert.equal(payload.type, 'assignment_confirmed');
  assert.equal(payload.category, 'booking');
  assert.equal(payload.targetRoute, 'my-bookings');
  assert.ok(payload.body.includes('استكمال ترتيبات'));
  assert.ok(!payload.body.includes('Kia Sportage'));
  assert.ok(!payload.body.includes('أحمد محمد'));
  assert.ok(payload.body.includes('2,400'));
  assert.ok(!(payload.dedupeKey || '').includes('Kia Sportage'));
  assert.ok(!(payload.dedupeKey || '').includes('أحمد محمد'));
});

test('deduplicates the same durable event across different minutes while preserving distinct revisions', () => {
  const items: UserNotification[] = [
    {
      id: 'n-old',
      title: 'أول إشعار',
      body: 'محتوى قديم',
      category: 'general',
      type: 'admin_message',
      createdAt: '2026-12-01T08:00:00.000Z',
      senderUid: 'admin-1',
      isRead: true,
      readAt: '2026-12-01T08:05:00.000Z',
    },
    {
      id: 'n-dup-1',
      title: 'حجز مؤكد',
      body: 'تم تأكيد الحجز',
      category: 'booking',
      type: 'booking_status',
      dedupeKey: 'booking:bk1:event:1',
      createdAt: '2026-12-02T10:15:01.000Z',
      senderUid: 'admin-1',
      isRead: false,
      readAt: null,
    },
    {
      id: 'n-dup-2',
      title: 'حجز مؤكد',
      body: 'تم تأكيد الحجز',
      category: 'booking',
      type: 'booking_status',
      dedupeKey: 'booking:bk1:event:1',
      createdAt: '2026-12-02T11:15:10.000Z',
      senderUid: 'admin-1',
      isRead: false,
      readAt: null,
    },
  ];

  items.push({
    id: 'n-next-event', title: 'رحلة قيد التنفيذ', body: 'تحديث جديد', category: 'booking',
    type: 'booking_status', dedupeKey: 'booking:bk1:event:2',
    createdAt: '2026-12-02T12:00:00.000Z', senderUid: 'admin-1', isRead: false, readAt: null,
  });
  const sorted = deduplicateAndSortNotifications(items);
  assert.equal(sorted.length, 3);
  assert.equal(sorted[0].id, 'n-next-event');
  assert.equal(sorted[1].id, 'n-dup-2');
  assert.equal(sorted[2].id, 'n-old');
});

test('validates notification draft fields and recipient selection', () => {
  assert.equal(
    validateNotificationDraft({ title: '', body: 'مرحبا', recipientIds: ['u1'] }).valid,
    false
  );
  assert.equal(
    validateNotificationDraft({ title: 'عنوان', body: '', recipientIds: ['u1'] }).valid,
    false
  );
  assert.equal(
    validateNotificationDraft({ title: 'عنوان', body: 'نص', recipientIds: [] }).valid,
    false
  );
  assert.equal(
    validateNotificationDraft({ title: 'عنوان', body: 'نص', recipientIds: ['u1', 'u2'] }).valid,
    true
  );
});

test('resolves legacy inbox categories into modern notification types cleanly', () => {
  assert.equal(resolveNotificationType({ category: 'booking' }), 'booking_status');
  assert.equal(resolveNotificationType({ category: 'service_update' }), 'operational_alert');
  assert.equal(resolveNotificationType({ category: 'offer' }), 'admin_message');
  assert.equal(
    resolveNotificationType({ category: 'booking', type: 'assignment_confirmed' }),
    'assignment_confirmed'
  );
});

test('sanitizes Firestore document IDs and validates allowed ID patterns', () => {
  const safeId = sanitizeFirestoreId('booking:123/45?test');
  assert.equal(isValidFirestoreId(safeId), true);
  assert.equal(hashStringCompact('abc'), hashStringCompact('abc'));
  const eventOne = buildDeterministicOperationalNotificationId('booking:bk1:event:1');
  const eventOneRetry = buildDeterministicOperationalNotificationId('booking:bk1:event:1');
  const eventTwo = buildDeterministicOperationalNotificationId('booking:bk1:event:2');
  assert.equal(eventOne, eventOneRetry);
  assert.notEqual(eventOne, eventTwo);
  assert.equal(isValidFirestoreId(eventOne), true);
  assert.equal(isValidFirestoreId(eventTwo), true);
});

test('configures explicit Firebase Cloud Messaging opt-in and background delivery without exposing server credentials', () => {
  const messagingClient = readFileSync(join(process.cwd(), 'src/lib/firebaseMessaging.ts'), 'utf8');
  const messagingWorker = readFileSync(join(process.cwd(), 'public/firebase-messaging-sw.js'), 'utf8');
  const bookingWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const pwaConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');
  const pushControl = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');

  assert.match(messagingClient, /firebase\/messaging/);
  assert.match(messagingClient, /getToken\s*\(/);
  assert.match(pushControl, /Notification\.requestPermission\(\)/);
  assert.match(messagingClient, /permission: NotificationPermission/);
  assert.match(messagingClient, /VITE_FIREBASE_VAPID_KEY/);
  assert.match(messagingWorker, /onBackgroundMessage/);
  assert.match(bookingWorker, /firebase\.messaging/);
  assert.match(bookingWorker, /messages:send/);
  // The messaging worker's path lives in one place and the build config reads it.
  const pwaIdentity = readFileSync(join(process.cwd(), 'src/lib/pwa.ts'), 'utf8');
  assert.match(pwaIdentity, /PWA_MESSAGING_WORKER_PATH = '\/firebase-messaging-sw\.js'/);
  assert.match(pwaConfig, /PWA_MESSAGING_WORKER_PATH/);

  assert.doesNotMatch(messagingWorker, /private_key|FIREBASE_SERVICE_ACCOUNT_JSON/);
  assert.doesNotMatch(messagingClient, /private_key|FIREBASE_SERVICE_ACCOUNT_JSON/);
});


test('claims admin push test requests atomically before sending and distinguishes FCM acceptance from device display', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /currentDocument\.updateTime=/);
  assert.match(worker, /status === "processing"/);
  assert.match(worker, /10 \* 60 \* 1000/);
  const claimIndex = worker.indexOf('claimAdminPushTestRequest(env, token, doc, requestPath)');
  const sendIndex = worker.indexOf('https://fcm.googleapis.com/v1/projects/', claimIndex);
  assert.ok(claimIndex >= 0, 'push test handler must claim each request');
  assert.ok(sendIndex > claimIndex, 'FCM send must occur only after the atomic claim');
  assert.match(worker, /FCM accepted the message; device display is not independently confirmed/);
});


test('uses one data-only notification path and records a nonce-protected display receipt', () => {
  const pushWorker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const messagingWorker = readFileSync(join(process.cwd(), 'public/firebase-messaging-sw.js'), 'utf8');
  const rules = readFileSync(join(process.cwd(), 'firestore.rules'), 'utf8');
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  const navbar = readFileSync(join(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
  const foregroundListener = readFileSync(join(process.cwd(), 'src/components/PushNotificationControl.tsx'), 'utf8');
  assert.doesNotMatch(foregroundListener, /user\.isAnonymous/);
  assert.match(app, /const LazyPushForegroundListener = React\.lazy\(\(\) =>[\s\S]*?import\('\.\/components\/PushNotificationControl'\)/);
  assert.match(app, /pushServicesReady && \([\s\S]*?<LazyPushForegroundListener \/>/);
  assert.doesNotMatch(navbar, /<PushForegroundListener \/>/);
  assert.match(pushWorker, /Use data-only messages/);
  assert.match(pushWorker, /receiptRequestId/);
  assert.match(pushWorker, /receiptNonce/);
  assert.doesNotMatch(pushWorker.slice(pushWorker.indexOf('async function sendPushToUid'), pushWorker.indexOf('async function processPushQueue')), /notification:\s*\{/);
  assert.match(messagingWorker, /self\.registration\.showNotification/);
  assert.match(messagingWorker, /displayReceiptNonce/);
  assert.match(messagingWorker, /displayMode: \{ stringValue: 'background' \}/);
  assert.match(rules, /request\.resource\.data\.displayReceiptNonce == resource\.data\.receiptNonce/);
  assert.match(rules, /hasOnly\(\['status', 'displayedAt', 'displayMode', 'displayReceiptNonce'\]\)/);
});


test('uses one global explicit opt-in action and bounds every device-registration stage', () => {
  const messagingClient = readFileSync(join(process.cwd(), 'src/lib/firebaseMessaging.ts'), 'utf8');
  const pushControl = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  const notificationCenter = readFileSync(join(process.cwd(), 'src/components/NotificationCenter.tsx'), 'utf8');
  const adminNotifications = readFileSync(join(process.cwd(), 'src/components/AdminOperationalNotifications.tsx'), 'utf8');

  const permissionRequest = pushControl.indexOf('Notification.requestPermission()');
  const messagingImport = pushControl.indexOf("await import('../lib/firebaseMessaging')", permissionRequest);
  assert.ok(permissionRequest >= 0 && messagingImport > permissionRequest,
    'browser permission must be requested in the click handler before the asynchronous Firebase Messaging import');
  assert.match(messagingClient, /enablePushNotifications\(permission: NotificationPermission\)/);
  assert.doesNotMatch(messagingClient, /Notification\.requestPermission\(\)/);
  assert.match(messagingClient, /navigator\.serviceWorker\.ready,[\s\S]*?12000/);
  assert.match(messagingClient, /getToken\([\s\S]*?20000/);
  assert.match(messagingClient, /setDoc\([\s\S]*?20000/);
  assert.match(pushControl, /await enablePushNotifications\(permission\)/);
  assert.match(pushControl, /تفعيل إشعارات رحلتك/);
  const pushGate = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlGate.tsx'), 'utf8');
  assert.match(app, /const LazyPushNotificationControlGate = React\.lazy\(\(\) =>[\s\S]*?import\('\.\/components\/PushNotificationControlGate'\)/);
  assert.match(app, /pushServicesReady && \([\s\S]*?<LazyPushNotificationControlGate suppressOnboarding=\{isBookingOpen\} \/>/);
  assert.match(pushGate, /React\.lazy\(\(\) =>[\s\S]*?import\('\.\/PushNotificationControlUI'\)/);
  assert.match(pushGate, /if \(!user \|\| user\.isAnonymous\) return null/);
  assert.match(pushGate, /onboardingOnly[\s\S]*?suppressOnboarding=\{suppressOnboarding\}/);
  assert.match(notificationCenter, /<PushNotificationControl suppressOnboarding \/>/);
  assert.match(adminNotifications, /<PushNotificationControl compact suppressOnboarding \/>/);
  assert.doesNotMatch(pushControl, /requestAdminPushTest\(/);
  assert.doesNotMatch(pushControl, /إرسال إشعار تجريبي/);
});


test('renders foreground FCM messages inside the open PWA with a same-origin navigation target', () => {
  const listener = readFileSync(join(process.cwd(), 'src/components/PushNotificationControl.tsx'), 'utf8');

  assert.match(listener, /setForegroundToast\(\{ id: toastId, title, body, url: targetUrl \}\)/);
  assert.match(listener, /new URL\(requestedUrl, window\.location\.origin\)/);
  assert.match(listener, /parsedTarget\.origin === window\.location\.origin/);
  assert.match(listener, /aria-live="assertive"/);
  assert.match(listener, /window\.location\.assign\(foregroundToast\.url\)/);
  assert.match(listener, /إشعار جديد/);
});


test('queues customer device pushes atomically for admin status and assignment updates', () => {
  const adminDashboard = readFileSync(join(process.cwd(), 'src/components/AdminDashboard.tsx'), 'utf8');
  const statusHandler = adminDashboard.slice(
    adminDashboard.indexOf('const handleUpdateStatus'),
    adminDashboard.indexOf('const handleSaveBookingManagement')
  );
  const managementHandler = adminDashboard.slice(
    adminDashboard.indexOf('const handleSaveBookingManagement'),
    adminDashboard.indexOf('const resetRuleForm')
  );

  for (const [name, handler] of [['status', statusHandler], ['price and assignment', managementHandler]]) {
    assert.match(handler, /doc\(db, 'pushQueue', notificationId\)/, `${name} update must create a push queue item`);
    assert.match(handler, /targetUid:\s*(customerId|currentBooking\.customerId)/);
    assert.match(handler, /status:\s*'pending'/);
    assert.match(handler, /attempts:\s*0/);
  }
});


test('claims customer push queue items atomically and backs off failed deliveries', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const claim = worker.slice(worker.indexOf('async function claimPushQueueItem'), worker.indexOf('async function processPushQueue'));
  const processor = worker.slice(worker.indexOf('async function processPushQueue'), worker.indexOf('async function createAlert'));

  assert.match(claim, /status: \{ stringValue: "processing" \}/);
  assert.match(claim, /currentDocument\.updateTime=/);
  assert.match(claim, /result\.status === 200/);
  assert.match(processor, /claimPushQueueItem\(env, accessToken, doc, queuePath\)/);
  assert.match(processor, /nextAttemptAt/);
  assert.match(processor, /Math\.min\(60, Math\.pow\(2/);
  assert.match(processor, /status: \{ stringValue: "pending" \}/);
  assert.match(processor, /method: "DELETE"/);
});


test('claims admin notification pushes atomically and retries failed FCM delivery', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const claim = worker.slice(worker.indexOf('async function claimAdminNotificationPush'), worker.indexOf('async function createAlert'));
  const alert = worker.slice(worker.indexOf('async function createAlert'), worker.indexOf('async function markBookingAlertDispatched'));

  assert.match(claim, /pushStatus: strField\("processing"\)/);
  assert.match(claim, /currentDocument\.updateTime=/);
  assert.match(claim, /result\.status === 200|claimed\.status === 200/);
  assert.match(alert, /claimAdminNotificationPush\(env,token,notificationDoc,documentPath\)/);
  assert.match(alert, /pushStatus:strField\("sent"\)/);
  assert.match(alert, /pushStatus:strField\("pending"\)/);
  assert.match(alert, /pushAttempts/);
  assert.match(alert, /pushNextAttemptAt/);
  assert.match(alert, /nextPushAttemptAt>Date.now\(\)/);
  assert.match(alert, /Math.min\(60,Math.pow\(2,Math.min\(attempts-1,6\)\)\)/);
});


test('exposes an admin-only device push test with explicit display acknowledgement', () => {
  const panel = readFileSync(join(process.cwd(), 'src/components/AdminOperationalNotifications.tsx'), 'utf8');
  assert.match(panel, /requestAdminPushTest\(setPushTestMessage\)/);
  assert.match(panel, /اختبار الإشعار/);
  assert.match(panel, /تم إرسال الإشعار التجريبي وعرضه على هذا الجهاز بنجاح/);
  assert.match(panel, /قبلت Firebase الإشعار، لكن المتصفح لم يؤكد عرضه/);
  assert.match(panel, /disabled=\{pushTestBusy\}/);
});


test('creates the initial customer booking push queue item and runs it through the scheduled FCM dispatcher', () => {
  const bookingModal = readFileSync(join(process.cwd(), 'src/components/BookingModal.tsx'), 'utf8');
  const bookingHandler = bookingModal.slice(
    bookingModal.indexOf('const persistBookingBeforeWhatsApp'),
    bookingModal.indexOf('const handleSubmitTripBooking')
  );
  const messagingClient = readFileSync(join(process.cwd(), 'src/lib/firebaseMessaging.ts'), 'utf8');
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const dispatcher = worker.slice(
    worker.indexOf('async function processPushQueue'),
    worker.indexOf('async function claimAdminNotificationPush')
  );
  const scheduledRun = worker.slice(worker.indexOf('async function run(env)'), worker.indexOf('export default'));

  assert.match(bookingHandler, /await createServerAuthoritativeBooking\(\{/);
  assert.match(bookingHandler, /const savedRecord = serverSubmission.record/);
  assert.doesNotMatch(bookingHandler, /await setDoc\(doc\(db, 'bookings', bookingId/);
  assert.match(bookingHandler, /buildCustomerDirectoryProfile\(/);
  assert.match(bookingHandler, /setDoc\(doc\(db, 'customers', customerId\), customerProfile, \{ merge: true \}\)/);
  assert.match(bookingHandler, /void Promise\.all\(\[/);
  assert.doesNotMatch(bookingHandler, /await setDoc\(doc\(db, 'customers', customerId\)/);
  assert.match(bookingHandler, /Booking saved, but customer directory sync failed/);
  assert.ok(
    bookingHandler.indexOf("setDoc(doc(db, 'customers', customerId), customerProfile") >
      bookingHandler.indexOf("await createServerAuthoritativeBooking({"),
    'Customer directory indexing must run only after the booking is persisted'
  );
  // Only the Worker queues the receipt push; the browser must not.
  assert.doesNotMatch(bookingHandler, /'pushQueue'/);
  assert.match(worker, /await ensureRecentCustomerBookingReceipt\(env, token, created\.data/);
  assert.match(messagingClient, /setDoc\(doc\(db, 'fcmTokens', id\)/);
  assert.match(dispatcher, /sendPushToUid\(/);
  assert.match(dispatcher, /bookingId,/);
  assert.match(dispatcher, /method: "DELETE"/);
  assert.match(scheduledRun, /await processPushQueue\(env,token(?:,tokenIndex)?\)/);
});


test('keeps booking-session inbox notifications visible and actionable for anonymous customers', () => {
  const center = readFileSync(join(process.cwd(), 'src/components/NotificationCenter.tsx'), 'utf8');
  const context = readFileSync(join(process.cwd(), 'src/contexts/NotificationContext.tsx'), 'utf8');
  assert.match(center, /if \(!user\) \{/);
  assert.doesNotMatch(center, /if \(!isRegisteredUser\)/);
  assert.match(context, /if \(!user \|\| notification\.openedAt\) return;/);
  assert.match(context, /if \(!user \|\| notification\.isRead\) return;/);
  assert.doesNotMatch(context, /user\.isAnonymous \|\| notification\.(openedAt|isRead)/);
});


test('keeps the admin message-center customer directory live as booking profiles are created', () => {
  const panel = readFileSync(join(process.cwd(), 'src/components/AdminMessagesPanel.tsx'), 'utf8');
  assert.match(panel, /onSnapshot\(\s*collection\(db, 'customerDirectoryProfiles'\)/);
  assert.doesNotMatch(panel, /getDocs\(collection\(db, 'customerDirectoryProfiles'\)\)/);
});

test('syncs every authenticated customer profile into the admin message-center directory', () => {
  const navbar = readFileSync(join(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
  const context = readFileSync(join(process.cwd(), 'src/contexts/NotificationContext.tsx'), 'utf8');
  const notifications = readFileSync(join(process.cwd(), 'src/lib/notifications.ts'), 'utf8');
  assert.doesNotMatch(navbar, /syncAuthenticatedCustomerAccount/);
  assert.match(context, /syncAuthenticatedCustomerAccount\(currentUser\)/);
  assert.match(context, /import\(['"]\.\.\/lib\/notifications['"]\)/);
  assert.match(notifications, /export async function syncAuthenticatedCustomerAccount/);
  assert.match(notifications, /setDoc\(doc\(db, 'customers', user\.uid\), payload, \{ merge: true \}\)/);
  assert.match(notifications, /setDoc\(doc\(db, 'customerDirectoryProfiles', user\.uid\), payload, \{ merge: true \}\)/);
  assert.match(notifications, /if \(!user \|\| user\.isAnonymous\) return/);
  assert.match(notifications, /payload\.email = user\.email\.trim\(\)/);
});


test('claims scheduled notification campaigns atomically and retries only recipients whose push was not accepted', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const claim = worker.slice(worker.indexOf('async function claimScheduledNotificationCampaign'), worker.indexOf('async function processScheduledNotificationCampaigns'));
  const processor = worker.slice(worker.indexOf('async function processScheduledNotificationCampaigns'), worker.indexOf('async function run(env)'));

  assert.match(claim, /status===\"processing\"/);
  assert.match(claim, /10\*60\*1000/);
  assert.match(claim, /currentDocument\.updateTime=/);
  assert.match(claim, /result\.status===200/);
  assert.match(processor, /claimScheduledNotificationCampaign\(env,token,doc,campaignPath\)/);
  assert.match(processor, /const deliveryPath=.*\/deliveries\//);
  assert.match(processor, /pushStatus=decodeFirestoreValue\(existingFields\.pushStatus\)/);
  assert.match(processor, /if\(pushStatus!==\"sent\"\)/);
  assert.match(processor, /pushStatus:\{stringValue:\"sent\"\}/);
  assert.match(processor, /campaignFailed===0/);
  assert.match(processor, /\"scheduled\"/);
  assert.match(processor, /nextAttemptAt/);
});

test('treats a missing per-recipient delivery receipt as a first delivery, not a worker failure', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /response\.status !== 409 && response\.status !== 404/);
  assert.match(worker, /const deliveryExists=Boolean\(existing\.data\?\.name\)/);
  assert.match(worker, /if\(!deliveryExists \|\| existingStatus!==\"sent\"\)/);
});


test('recovers a missing initial customer booking inbox and push queue from recent durable bookings', () => {
  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  const recovery = worker.slice(worker.indexOf('async function ensureRecentCustomerBookingReceipt'), worker.indexOf('async function processPushQueue'));
  const queue = worker.slice(worker.indexOf('async function processPushQueue'), worker.indexOf('async function claimAdminNotificationPush'));
  const scheduledRun = worker.slice(worker.indexOf('async function run(env)'), worker.indexOf('export default'));

  assert.match(recovery, /customerReceiptPushAcceptedAt/);
  assert.match(recovery, /now-createdAt>24\*HOUR/);
  assert.match(recovery, /createDocumentIfMissing\(env,token,inboxPath/);
  assert.match(recovery, /createDocumentIfMissing\(env,token,queuePath/);
  assert.match(recovery, /status:strField\("pending"\)/);
  assert.match(queue, /markBookingReceiptPushAccepted\(env,accessToken,bookingId/);
  assert.match(queue, /customerReceiptPushAcceptedAt/);
  assert.match(scheduledRun, /ensureRecentCustomerBookingReceipt\(env,token,bookingDoc,recoveryNow\)/);
});


test('the push opt-in never stands in front of a shared booking link', () => {
  const signedInFirstVisit = {
    signedIn: true,
    anonymous: false,
    completed: false,
    permissionGranted: false,
    dismissedThisSession: false,
    suppressed: false,
  };
  assert.equal(shouldOpenPushOnboarding(signedInFirstVisit), true);

  // A shared /book link opens the form, so the sheet is suppressed there.
  assert.equal(shouldOpenPushOnboarding({ ...signedInFirstVisit, suppressed: true }), false);
  assert.equal(shouldOpenPushOnboarding({ ...signedInFirstVisit, anonymous: true }), false);
  assert.equal(shouldOpenPushOnboarding({ ...signedInFirstVisit, signedIn: false }), false);
  assert.equal(shouldOpenPushOnboarding({ ...signedInFirstVisit, dismissedThisSession: true }), false);
  assert.equal(shouldOpenPushOnboarding({ ...signedInFirstVisit, completed: true, permissionGranted: true }), false);

  const pushControl = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.match(pushControl, /shouldOpenPushOnboarding\(/);
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  const pushGate = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlGate.tsx'), 'utf8');
  assert.match(app, /const LazyPushNotificationControlGate = React\.lazy\(\(\) =>[\s\S]*?import\('\.\/components\/PushNotificationControlGate'\)/);
  assert.match(app, /pushServicesReady && \([\s\S]*?<LazyPushNotificationControlGate suppressOnboarding=\{isBookingOpen\} \/>/);
  assert.match(pushGate, /React\.lazy\(\(\) =>[\s\S]*?import\('\.\/PushNotificationControlUI'\)/);
  assert.match(pushGate, /if \(!user \|\| user\.isAnonymous\) return null/);
  assert.match(pushGate, /onboardingOnly[\s\S]*?suppressOnboarding=\{suppressOnboarding\}/);
});

test('a browser push failure reaches the customer in Arabic, never raw', () => {
  const raw = Object.assign(new Error('Registration failed - push service error'), { name: 'FirebaseError' });
  const text = describePushFailure(raw);
  assert.doesNotMatch(text, /Registration failed|push service error/i);
  assert.match(text, /[\u0600-\u06FF]/);

  const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
  assert.doesNotMatch(describePushFailure(denied), /Permission denied/i);

  const ownArabic = 'لم يتم منح إذن إشعارات الهاتف.';
  assert.equal(describePushFailure(new Error(ownArabic)), ownArabic);
  assert.match(describePushFailure('something odd'), /[\u0600-\u06FF]/);

  const pushControl = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.doesNotMatch(pushControl, /setMessage\(error instanceof Error \? error\.message/);
  assert.match(pushControl, /console\.warn\('\[Push\] Enabling notifications failed:'/);
});

test('the messaging worker loads the same Firebase SDK version the app ships', () => {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  const expected = String(pkg.dependencies.firebase || '').replace(/^[\^~]/, '');
  assert.ok(expected.length > 0, 'firebase must be a direct dependency');
  const worker = readFileSync(join(process.cwd(), 'public/firebase-messaging-sw.js'), 'utf8');
  const loaded = [...worker.matchAll(/firebasejs\/([0-9]+\.[0-9]+\.[0-9]+)\//g)].map((match) => match[1]);
  assert.ok(loaded.length > 0, 'the messaging worker must load the Firebase SDK');
  for (const version of loaded) assert.equal(version, expected);
});

test('a rotated or abandoned device token never stays registered', () => {
  const messaging = readFileSync(join(process.cwd(), 'src/lib/firebaseMessaging.ts'), 'utf8');
  const navbar = readFileSync(join(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');

  // The device remembers the document it wrote, deletes it when the token
  // rotates, and forgets it when the customer turns notifications off.
  assert.match(messaging, /aw-push-token-doc-/);
  assert.match(messaging, /previousId !== id[\s\S]*?deleteDoc\(doc\(db, 'fcmTokens', previousId\)\)/);
  assert.match(messaging, /rememberedId[\s\S]*?deleteDoc\(doc\(db, 'fcmTokens', rememberedId\)\)/);
  assert.match(messaging, /rememberTokenDocument\(user\.uid, id\)/);
  assert.match(messaging, /rememberTokenDocument\(user\.uid, null\)/);

  // Signing out removes the registration while the session can still write it.
  const logout = navbar.slice(navbar.indexOf('const handleLogout'));
  assert.match(logout.slice(0, 900), /disablePushNotifications\(\)/);
});

test('a rotated browser token is re-registered when the app opens', () => {
  const control = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.match(control, /Notification\.permission === 'granted'/);
  assert.match(control, /enablePushNotifications\('granted'\)/);
  assert.match(control, /Background token refresh failed/);
});

test('a device push never carries a name, a phone, a pickup point or a destination', () => {
  const body = buildPushSafeBody({ bookingId: 'booking_1234567890', summary: 'تحديث حالة الحجز' });
  assert.match(body, /#booking_/);
  assert.ok(body.length <= 180);
  assert.doesNotMatch(body, /الإسكندرية|مطار|01[0-9]{9}/);

  const worker = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.match(worker, /const pushBody=bookingReceiptPushBody\(bookingId\)/);
  assert.match(worker, /body:strField\(pushBody\)/);
  const admin = readFileSync(join(process.cwd(), 'src/components/AdminDashboard.tsx'), 'utf8');
  const safeWrites = admin.match(/body: buildPushSafeBody\(\{ bookingId, summary: notificationPayload\.title \}\)/g) || [];
  assert.equal(safeWrites.length, 2, 'both admin push writes must use the safe body');
  assert.doesNotMatch(admin, /body: notificationPayload\.body,/);
});

test('a refused permission is never asked for again, and iOS asks for an install first', () => {
  const base = {
    signedIn: true, anonymous: false, completed: false, permissionGranted: false,
    dismissedThisSession: false, suppressed: false,
  };
  assert.equal(shouldOpenPushOnboarding(base), true);
  // Once the customer blocks the prompt, the browser will not show it again, so
  // reopening the sheet only nags. The in-app inbox is the path.
  assert.equal(shouldOpenPushOnboarding({ ...base, permissionDenied: true }), false);
  const control = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.match(control, /permissionDenied: typeof Notification !== 'undefined' && Notification.permission === 'denied'/);

  // iPhone Safari in a tab cannot receive web push at all.
  assert.equal(needsIosInstallGuidance({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', standalone: false }), true);
  assert.equal(needsIosInstallGuidance({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', standalone: true }), false);
  assert.equal(needsIosInstallGuidance({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', standalone: false }), false);
  assert.match(control, /needsIosInstallGuidance\(/);
  assert.match(control, /sheetView === 'ios-install' && \(/);
});
