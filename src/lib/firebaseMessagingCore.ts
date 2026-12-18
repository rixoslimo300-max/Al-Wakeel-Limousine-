import { app } from './firebaseApp';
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
  // Use the shared app explicitly. getApp() threw "No Firebase App '[DEFAULT]'"
  // whenever this listener started before the app singleton was imported.
  return onMessage(getMessaging(app), callback);
}
