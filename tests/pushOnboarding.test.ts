import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  describePushFailureInfo,
  PushRegistrationError,
  pushFailureCode,
  resolvePushSheetView,
} from '../src/lib/pushOnboarding';

test('a failed device registration never sits next to "your step is done"', () => {
  // The screen the owner photographed showed both at once. The view is now one
  // value, so a failure and the completion card cannot coexist.
  assert.equal(resolvePushSheetView({ permissionDenied: false, failure: true, iosInstallGuidance: false }), 'failed');
  assert.equal(resolvePushSheetView({ permissionDenied: false, failure: false, iosInstallGuidance: false }), 'ready');
  assert.equal(resolvePushSheetView({ permissionDenied: true, failure: true, iosInstallGuidance: false }), 'permission-denied');
  assert.equal(resolvePushSheetView({ permissionDenied: false, failure: false, iosInstallGuidance: true }), 'ios-install');

  const control = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.match(control, /sheetView === 'failed' \? \(/);
  assert.match(control, /sheetView === 'failed' \? 'إعادة المحاولة'/);
  // The success card is the last branch, never a sibling of the failure panel.
  assert.ok(control.indexOf("sheetView === 'failed'") < control.indexOf('تفعيل واحد… وخطوتك خلصت'));
});

test('a push failure carries the step that failed and a reference we can act on', () => {
  const tokenFailure = Object.assign(new Error('FirebaseError messaging/token-subscribe-failed'), { name: 'FirebaseError' });
  const info = describePushFailureInfo(tokenFailure);
  assert.equal(info.step, 'token');
  assert.equal(info.code, 'messaging/token-subscribe-failed');
  assert.match(info.message, /[\u0600-\u06FF]/);
  assert.doesNotMatch(info.message, /token-subscribe|FirebaseError/);

  const permission = describePushFailureInfo(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }));
  assert.equal(permission.step, 'permission');
  assert.equal(pushFailureCode(Object.assign(new Error('x'), { name: 'AbortError' })), 'AbortError');

  // A failure raised inside our own registration path keeps its own step and code.
  const typed = new PushRegistrationError('server', 'لم يؤكد الخادم حفظ تسجيل هذا الجهاز خلال 20 ثانية.', 'token-save-failed');
  const typedInfo = describePushFailureInfo(typed);
  assert.equal(typedInfo.step, 'server');
  assert.equal(typedInfo.code, 'token-save-failed');
  assert.match(typedInfo.message, /لم يؤكد الخادم/);

  // A typed failure whose message came from the browser still gets a sentence.
  const rawOnly = new PushRegistrationError('token', '', 'messaging/token-subscribe-failed', 'FirebaseError messaging/token-subscribe-failed');
  const rawInfo = describePushFailureInfo(rawOnly);
  assert.equal(rawInfo.step, 'token');
  assert.match(rawInfo.message, /[\u0600-\u06FF]/);
});

test('a device stuck on a dead push subscription is cleared and retried once', () => {
  const messaging = readFileSync(join(process.cwd(), 'src/lib/firebaseMessaging.ts'), 'utf8');
  // The stored subscription and the FCM token are both dropped, then the same
  // request runs again. Without this, a device whose registration Google's push
  // service no longer accepts fails identically forever.
  assert.match(messaging, /clearStaleDeviceRegistration/);
  assert.match(messaging, /pushManager\.getSubscription\(\)/);
  assert.match(messaging, /existing\.unsubscribe\(\)/);
  assert.match(messaging, /deleteToken\(messaging\)/);
  const tokenRequests = messaging.match(/getToken\(messaging, \{ vapidKey: VAPID_KEY, serviceWorkerRegistration: registration \}\)/g) || [];
  assert.ok(tokenRequests.length >= 2, 'the token request must be retried after the device is cleared');
  assert.match(messaging, /isPermissionFailure/);
});

test('a failed background refresh stops claiming the device is registered', () => {
  const control = readFileSync(join(process.cwd(), 'src/components/PushNotificationControlUI.tsx'), 'utf8');
  assert.match(control, /Background token refresh failed/);
  assert.match(control, /localStorage\.removeItem\(`aw-push-onboarding-\$\{uid\}`\)/);
  assert.match(control, /storeFailure\(uid, info\)/);
  // The status line must not fall through to "this device is registered".
  assert.match(control, /\? 'الإشعارات غير مفعّلة على هذا الجهاز\.'/);
});
