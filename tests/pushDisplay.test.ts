import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { shouldDisplaySystemNotification } from '../src/lib/pushDisplay';

test('a push that arrives while the app is visible stays inside the app', () => {
  assert.equal(shouldDisplaySystemNotification({ type: 'booking_status', visibilityState: 'visible' }), false);
  assert.equal(shouldDisplaySystemNotification({ type: 'booking_received', visibilityState: 'visible' }), false);
  assert.equal(shouldDisplaySystemNotification({ type: 'booking_status', visibilityState: 'hidden' }), true);
  // The admin push test exists to prove this device displays, so it always shows.
  assert.equal(shouldDisplaySystemNotification({ type: 'push_test', visibilityState: 'visible' }), true);
});

test('exactly one foreground listener displays a system notification', () => {
  const context = readFileSync(join(process.cwd(), 'src/contexts/NotificationContext.tsx'), 'utf8');
  const control = readFileSync(join(process.cwd(), 'src/components/PushNotificationControl.tsx'), 'utf8');
  assert.match(context, /shouldDisplaySystemNotification\(\{ type: data\.type, visibilityState: document\.visibilityState \}\)/);
  assert.match(context, /showNotification\(/);
  // The settings control used to show a second copy of the same push.
  assert.doesNotMatch(control, /showNotification\(/);
});
