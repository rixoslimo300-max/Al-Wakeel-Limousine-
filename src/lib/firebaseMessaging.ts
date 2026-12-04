import { getApp } from 'firebase/app';
import { deleteToken, getMessaging, getToken, isSupported, onMessage, type MessagePayload } from 'firebase/messaging';
import { auth, db, deleteDoc, doc, setDoc } from './firebase';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

async function tokenDocumentId(uid: string, token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const suffix = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${uid}_${suffix.slice(0, 48)}`;
}

export async function isPushMessagingSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export async function enablePushNotifications(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('سجّل الدخول أولًا لتفعيل إشعارات الهاتف.');
  if (!VAPID_KEY?.trim()) throw new Error('إعداد مفتاح Web Push في Firebase لم يكتمل بعد.');
  if (!(await isPushMessagingSupported())) throw new Error('هذا المتصفح لا يدعم إشعارات Firebase Push.');

  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('لم يتم منح إذن إشعارات الهاتف.');

  const registration = await navigator.serviceWorker.ready;
  const messaging = getMessaging(getApp());
  const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error('لم يتمكن المتصفح من إنشاء رمز الإشعارات.');

  const id = await tokenDocumentId(user.uid, token);
  await setDoc(doc(db, 'fcmTokens', id), {
    uid: user.uid,
    token,
    updatedAt: new Date().toISOString(),
    platform: /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'web',
  }, { merge: true });
}

export async function disablePushNotifications(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !(await isPushMessagingSupported())) return;
  const messaging = getMessaging(getApp());
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(messaging, VAPID_KEY ? { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration } : { serviceWorkerRegistration: registration });
  if (token) {
    const id = await tokenDocumentId(user.uid, token);
    await deleteDoc(doc(db, 'fcmTokens', id));
  }
  await deleteToken(messaging);
}

export async function listenForForegroundPush(
  callback: (payload: MessagePayload) => void
): Promise<() => void> {
  if (!(await isPushMessagingSupported())) return () => undefined;
  return onMessage(getMessaging(getApp()), callback);
}
