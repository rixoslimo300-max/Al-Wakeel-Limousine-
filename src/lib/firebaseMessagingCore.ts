import { getApp } from 'firebase/app';
import { getMessaging, isSupported, onMessage, type MessagePayload } from 'firebase/messaging';

export async function isPushMessagingSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export async function listenForForegroundPush(
  callback: (payload: MessagePayload) => void
): Promise<() => void> {
  if (!(await isPushMessagingSupported())) return () => undefined;
  return onMessage(getMessaging(getApp()), callback);
}
