import { getApp } from 'firebase/app';
import { deleteToken, getMessaging, getToken } from 'firebase/messaging';
import { isPushMessagingSupported } from './firebaseMessagingCore';
import { PWA_WORKER_PATH } from './pwa';
export { isPushMessagingSupported, listenForForegroundPush } from './firebaseMessagingCore';
import { auth } from './firebaseAuth';
import { db, addDoc, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from './firebaseFirestore';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

function withTimeout<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    operation,
    new Promise<T>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

/**
 * Bind Firebase Messaging to the app's own root-scoped PWA registration.
 * serviceWorker.ready by itself does not express which script the caller
 * intends to use while an older registration is being replaced.
 */
async function getPushServiceWorkerRegistration(timeoutMessage: string): Promise<ServiceWorkerRegistration> {
  const expectedScope = new URL('/', window.location.origin).href;
  const registration = await withTimeout(
    navigator.serviceWorker.register(PWA_WORKER_PATH, { scope: '/', updateViaCache: 'none' }),
    12000,
    timeoutMessage
  );
  const readyRegistration = await withTimeout(
    navigator.serviceWorker.ready,
    12000,
    timeoutMessage
  );
  if (registration.scope !== expectedScope || readyRegistration.scope !== registration.scope) {
    throw new Error('تعذر ربط إشعارات Firebase بخدمة التطبيق المسجلة على النطاق الصحيح.');
  }
  if (!readyRegistration.active) {
    throw new Error('لم يتم تنشيط خدمة التطبيق اللازمة لتسجيل إشعارات الهاتف.');
  }
  return readyRegistration;
}

// A device keeps the id of the token document it wrote last, so a rotated
// token can delete its predecessor instead of leaving a dead registration
// behind. Firestore refuses to list this collection, so remembering the id is
// the only way a browser can clean up after itself.
function rememberedTokenDocumentKey(uid: string): string {
  return `aw-push-token-doc-${uid}`;
}

function rememberTokenDocument(uid: string, id: string | null): void {
  try {
    if (id) localStorage.setItem(rememberedTokenDocumentKey(uid), id);
    else localStorage.removeItem(rememberedTokenDocumentKey(uid));
  } catch {
    /* storage unavailable */
  }
}

function rememberedTokenDocument(uid: string): string {
  try {
    return localStorage.getItem(rememberedTokenDocumentKey(uid)) || '';
  } catch {
    return '';
  }
}

async function tokenDocumentId(uid: string, token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const suffix = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${uid}_${suffix.slice(0, 48)}`;
}

export async function enablePushNotifications(permission: NotificationPermission): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('سجّل الدخول أولًا لتفعيل إشعارات الهاتف.');
  if (!VAPID_KEY?.trim()) throw new Error('إعداد مفتاح Web Push في Firebase لم يكتمل بعد.');
  if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('هذا المتصفح لا يدعم إشعارات الويب.');
  }

  // Permission is requested by the click handler before its first await, preserving browser user activation.
  // Device-token creation and Firestore registration happen only after permission is granted.
  if (permission !== 'granted' || Notification.permission !== 'granted') {
    throw new Error('لم يتم منح إذن إشعارات الهاتف.');
  }
  if (!(await isPushMessagingSupported())) throw new Error('هذا المتصفح لا يدعم إشعارات Firebase Push.');

  const registration = await getPushServiceWorkerRegistration('استغرق تجهيز خدمة الإشعارات وقتًا أطول من اللازم. حاول مرة أخرى.');
  const messaging = getMessaging(getApp());
  const token = await withTimeout(
    getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration }),
    20000,
    'تعذر تجهيز رمز الإشعارات في الوقت المحدد. حاول مرة أخرى.'
  );
  if (!token) throw new Error('لم يتمكن المتصفح من إنشاء رمز الإشعارات.');

  const id = await tokenDocumentId(user.uid, token);
  // A token that Firebase rotated away from can never receive a message again;
  // removing it here keeps one registration per device instead of one per
  // rotation.
  const previousId = rememberedTokenDocument(user.uid);
  if (previousId && previousId !== id) {
    try { await deleteDoc(doc(db, 'fcmTokens', previousId)); } catch { /* already gone */ }
  }
  await withTimeout(
    setDoc(doc(db, 'fcmTokens', id), {
    uid: user.uid,
    token,
    updatedAt: new Date().toISOString(),
    platform: /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'web',
    }, { merge: true }),
    20000,
    'لم يؤكد الخادم حفظ تسجيل هذا الجهاز خلال 20 ثانية. لم نعلن اكتمال التفعيل؛ يمكنك المحاولة مرة أخرى.'
  );
  rememberTokenDocument(user.uid, id);
}


/**
 * Sends the test notification right now and returns FCM's own answer, so the
 * dashboard can show "قبلت FCM" inside the click instead of waiting for the
 * next scheduled run. The Worker sends only to the caller's own devices.
 */
/**
 * Delivers the notification a status change already wrote for this booking,
 * without waiting for the next scheduled run. The Worker reads the booking and
 * the queue item from Firestore; nothing about the recipient or the wording
 * comes from this call.
 */
export async function flushBookingNotification(bookingId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !bookingId) return;
  const idToken = await user.getIdToken();
  const base = (await import('./bookingApi')).BOOKING_API_URL.replace(/\/api\/bookings\/?$/, '');
  const response = await fetch(`${base}/api/admin/push-test`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ bookingId }),
  });
  if (!response.ok) throw new Error(`تعذر إرسال إشعار تغيير الحالة فورًا (${response.status}).`);
}

export async function sendAdminPushTestNow(): Promise<{
  devices: number;
  accepted: number;
  failed: number;
  results: Array<{ accepted: boolean; status: number; messageId: string; error: string }>;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('سجّل الدخول بحساب الإدارة أولًا.');
  const idToken = await user.getIdToken();
  const base = (await import('./bookingApi')).BOOKING_API_URL.replace(/\/api\/bookings\/?$/, '');
  const response = await fetch(`${base}/api/admin/push-test`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: '{}',
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد ثم أعد الاختبار.');
  if (response.status === 403) throw new Error('الحساب الحالي مش حساب إدارة مفعّل، فمش قادر يبعت اختبار إشعار.');
  if (response.status === 429) throw new Error('محاولات كتير في وقت قصير. استنى دقيقة وحاول تاني.');
  if (!response.ok) throw new Error(`خدمة الإشعارات ردّت بحالة ${response.status}. حاول بعد قليل.`);
  if (payload?.error === 'no_registered_device') {
    throw new Error('مفيش أي جهاز مسجّل على هذا الحساب. فعّل الإشعارات على هذا الجهاز الأول.');
  }
  return {
    devices: Number(payload?.devices) || 0,
    accepted: Number(payload?.accepted) || 0,
    failed: Number(payload?.failed) || 0,
    results: Array.isArray(payload?.results) ? payload.results : [],
  };
}

export async function requestAdminPushTest(onStage?: (message: string) => void): Promise<'displayed' | 'accepted'> {
  const user = auth.currentUser;
  if (!user) throw new Error('سجّل الدخول بحساب الإدارة أولًا.');
  if (!VAPID_KEY?.trim()) throw new Error('إعداد مفتاح إشعارات الويب غير مكتمل.');
  if (!(await isPushMessagingSupported()) || Notification.permission !== 'granted') {
    throw new Error('فعّل إذن إشعارات الهاتف على هذا الجهاز أولًا.');
  }

  onStage?.('جارٍ فحص تسجيل خدمة الإشعارات في المتصفح...');
  const registration = await getPushServiceWorkerRegistration('توقف المتصفح أثناء تجهيز خدمة الإشعارات (Service Worker). لم يُرسل طلب الاختبار إلى الخادم.');
  onStage?.('خدمة الإشعارات جاهزة؛ جارٍ التحقق من تسجيل هذا الجهاز...');
  const messaging = getMessaging(getApp());
  const token = await withTimeout(
    getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration }),
    20000,
    'استغرق Firebase وقتًا أطول من اللازم للتحقق من تسجيل الجهاز. لم يبدأ إرسال الاختبار.'
  );
  if (!token) throw new Error('لم يتم العثور على رمز هذا الجهاز.');
  const tokenId = await tokenDocumentId(user.uid, token);
  const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
  const receiptNonce = btoa(Array.from(nonceBytes, (byte) => String.fromCharCode(byte)).join(''))
    .replace(/=+$/g, '')
    .replaceAll('+', '-')
    .replaceAll('/', '_');
  onStage?.('تم التحقق من الجهاز؛ جارٍ إنشاء طلب اختبار آمن...');
  const requestRef = await withTimeout(
    addDoc(collection(db, 'adminPushTestRequests'), {
      uid: user.uid,
      tokenDocumentId: tokenId,
      createdAt: new Date().toISOString(),
      status: 'pending',
      receiptNonce
    }),
    20000,
    'لم يؤكد Firestore إنشاء طلب الاختبار خلال 20 ثانية. قد يكون الطلب سُجل بالفعل؛ لا تكرر الاختبار فورًا.'
  );

  onStage?.('تم تسجيل الطلب؛ جارٍ انتظار رد خادم الإشعارات...');
  return await new Promise<'displayed' | 'accepted'>((resolve, reject) => {
    let settled = false;
    let acceptedByFcm = false;
    const finish = (result?: 'displayed' | 'accepted', error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      unsubscribe();
      if (error) reject(error);
      else resolve(result || 'accepted');
    };
    const timeout = setTimeout(() => {
      if (acceptedByFcm) {
        finish('accepted');
      } else {
        finish(undefined, new Error('لم يصل رد خادم الإشعارات خلال 75 ثانية. أعد المحاولة بعد قليل.'));
      }
    }, 75000);
    const unsubscribe = onSnapshot(requestRef, (snapshot) => {
      if (!snapshot.exists()) {
        finish(undefined, new Error('تعذر العثور على نتيجة اختبار الإشعار.'));
        return;
      }
      const result = snapshot.data();
      if (result.status === 'sent') {
        acceptedByFcm = true;
        onStage?.('قبلت Firebase الطلب؛ جارٍ انتظار تأكيد المتصفح على عرض الإشعار...');
      } else if (result.status === 'displayed') {
        finish('displayed');
      } else if (result.status === 'failed') {
        finish(undefined, new Error(typeof result.resultMessage === 'string' ? result.resultMessage : 'رفض خادم الإشعارات إرسال الرسالة.'));
      }
    }, (error) => finish(undefined, new Error(error.message || 'تعذر متابعة نتيجة اختبار الإشعار.')));
  });
}

export async function acknowledgePushDisplay(
  requestId: string,
  receiptNonce: string,
  displayMode: 'foreground' | 'background'
): Promise<void> {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(requestId) || !/^[A-Za-z0-9_-]{43}$/.test(receiptNonce)) return;
  const requestRef = doc(db, 'adminPushTestRequests', requestId);
  await new Promise<void>((resolve, reject) => {
    let finished = false;
    let unsubscribe: () => void = () => {};
    const timeout = setTimeout(() => finish(new Error('انتهت مهلة انتظار اعتماد طلب الاختبار من الخادم.')), 15000);
    const finish = (error?: Error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      unsubscribe();
      if (error) reject(error); else resolve();
    };
    unsubscribe = onSnapshot(requestRef, (snapshot) => {
      if (!snapshot.exists()) return finish(new Error('اختفى طلب اختبار الإشعارات.'));
      const status = snapshot.data().status;
      if (status === 'displayed') return finish();
      if (status === 'failed') return finish(new Error('رفض خادم الإشعارات الطلب.'));
      if (status !== 'sent') return;
      void updateDoc(requestRef, {
        status: 'displayed',
        displayedAt: new Date().toISOString(),
        displayMode,
        displayReceiptNonce: receiptNonce
      }).then(() => finish()).catch((error: unknown) => finish(error instanceof Error ? error : new Error('تعذر اعتماد عرض الإشعار.')));
    }, (error) => finish(new Error(error.message || 'تعذر متابعة طلب الاختبار.')));
  });
}

export async function disablePushNotifications(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !(await isPushMessagingSupported())) return;
  const messaging = getMessaging(getApp());
  const registration = await getPushServiceWorkerRegistration('تعذر تجهيز خدمة الإشعارات لإيقاف تسجيل هذا الجهاز.');
  const token = await getToken(messaging, VAPID_KEY ? { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration } : { serviceWorkerRegistration: registration });
  if (token) {
    const id = await tokenDocumentId(user.uid, token);
    await deleteDoc(doc(db, 'fcmTokens', id));
  }
  // Also remove whatever this device registered before, in case the browser
  // rotated the token since then.
  const rememberedId = rememberedTokenDocument(user.uid);
  if (rememberedId) {
    try { await deleteDoc(doc(db, 'fcmTokens', rememberedId)); } catch { /* already gone */ }
  }
  rememberTokenDocument(user.uid, null);
  await deleteToken(messaging);
}
