import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { clearSyncedAccountCache } from '../lib/syncedAccountCache';
import { ACCOUNT_NEEDED_EVENT, hasPersistedAuthSession, routeNeedsAccount } from '../lib/firebaseSession';
import { shouldDisplaySystemNotification } from '../lib/pushDisplay';
import type { UserNotification } from '../types';

export interface NotificationContextValue {
  user: User | null;
  isRegisteredUser: boolean;
  notifications: UserNotification[];
  unreadCount: number;
  loading: boolean;
  offlineMode: boolean;
  error: string | null;
  latestLiveNotification: UserNotification | null;
  dismissLiveAlert: () => void;
  markAsOpened: (notification: UserNotification) => Promise<void>;
  markAsRead: (notification: UserNotification) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  reconnectTick: number;
  retryConnection: () => void;
}

function playNotificationTone(audio: AudioContext): void {
  const startAt = audio.currentTime;
  [880, 1174].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const noteStart = startAt + index * 0.14;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, noteStart);
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.18);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.19);
  });
}

async function isOfflineError(error: unknown): Promise<boolean> {
  try {
    const { isOfflineOrNetworkError } = await import('../lib/firebaseFirestore');
    return isOfflineOrNetworkError(error);
  } catch {
    return false;
  }
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [offlineMode, setOfflineMode] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [error, setError] = useState<string | null>(null);
  const [latestLiveNotification, setLatestLiveNotification] = useState<UserNotification | null>(null);
  const [reconnectTick, setReconnectTick] = useState<number>(0);

  const activeUidRef = useRef<string | null>(null);
  const stopPresenceRef = useRef<(() => void) | null>(null);
  const lastProfileReloadUidRef = useRef<string | null>(null);
  const initialSnapshotDoneRef = useRef<boolean>(false);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const audioContextRef = useRef<AudioContext | null>(null);
  const soundPlayedIdsRef = useRef<Set<string>>(new Set());
  const latestNotificationRef = useRef<UserNotification | null>(null);
  latestNotificationRef.current = latestLiveNotification;

  const isRegisteredUser = Boolean(user && !user.isAnonymous);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let started = false;

    // firebase/auth is a download of its own. It is fetched only when this
    // device can actually have a session (a returning visitor), on a route that
    // cannot render without one, or when a flow asks for it through
    // requestAccountSession(). A first-time visitor never pays for it.
    const startAuth = () => {
      if (started || !active) return;
      started = true;
      window.removeEventListener(ACCOUNT_NEEDED_EVENT, startAuth);

      void import('../lib/firebaseAuth').then((firebaseAuth) => {
      if (!active) return;
      const { auth, onIdTokenChanged } = firebaseAuth;
      setUser(auth.currentUser);
      unsubscribe = onIdTokenChanged(auth, (currentUser) => {
        if (!active) return;
        const nextUid = currentUser ? currentUser.uid : null;
        if (activeUidRef.current !== nextUid) {
          activeUidRef.current = nextUid;
          initialSnapshotDoneRef.current = false;
          knownIdsRef.current = new Set();
          setNotifications([]);
          setLatestLiveNotification(null);
          setError(null);
          stopPresenceRef.current?.();
          stopPresenceRef.current = null;
          if (currentUser) {
            void import('../lib/presence').then(({ startPresenceTracking }) => {
              if (!active || auth.currentUser?.uid !== currentUser.uid) return;
              stopPresenceRef.current = startPresenceTracking(currentUser);
            }).catch((presenceError: unknown) => {
              console.warn('Presence tracking could not start:', presenceError);
            });
          }
        }
        if (!currentUser) {
          clearSyncedAccountCache();
          lastProfileReloadUidRef.current = null;
        }
        setUser(currentUser);
        if (currentUser && !currentUser.isAnonymous) {
          void import('../lib/notifications')
            .then(({ syncAuthenticatedCustomerAccount }) => syncAuthenticatedCustomerAccount(currentUser))
            .catch((syncError: unknown) => {
              console.warn('Customer profile account sync deferred:', syncError);
            });
          if (lastProfileReloadUidRef.current !== currentUser.uid) {
            lastProfileReloadUidRef.current = currentUser.uid;
            void currentUser.reload().then(() => {
              if (active && auth.currentUser?.uid === currentUser.uid) {
                setUser(auth.currentUser || currentUser);
              }
            }).catch((reloadError: unknown) => {
              console.warn('Could not refresh authenticated profile; using cached user data.', reloadError);
            });
          }
        }
      });
      }).catch((authLoadError: unknown) => {
        if (!active) return;
        setError('تعذر تهيئة جلسة الحساب حاليًا. أعد تحميل التطبيق إذا استمرت المشكلة.');
        console.error('Firebase Auth could not be loaded:', authLoadError);
      });
    };

    window.addEventListener(ACCOUNT_NEEDED_EVENT, startAuth);
    if (routeNeedsAccount(window.location.pathname)) {
      startAuth();
    } else {
      void hasPersistedAuthSession().then((hasSession) => {
        if (hasSession) startAuth();
      });
    }

    return () => {
      active = false;
      window.removeEventListener(ACCOUNT_NEEDED_EVENT, startAuth);
      unsubscribe?.();
      stopPresenceRef.current?.();
      stopPresenceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const unlockAudio = () => {
      if (!audioContextRef.current && typeof window !== 'undefined' && window.AudioContext) {
        audioContextRef.current = new window.AudioContext();
      }
      const audio = audioContextRef.current;
      if (audio?.state === 'suspended') {
        void audio.resume().then(() => {
          const pending = latestNotificationRef.current;
          if (pending && audio.state === 'running' && !soundPlayedIdsRef.current.has(pending.id)) {
            playNotificationTone(audio);
            soundPlayedIdsRef.current.add(pending.id);
          }
        }).catch(() => undefined);
      }
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    const notification = latestLiveNotification;
    const audio = audioContextRef.current;
    if (!notification || !audio || audio.state !== 'running' || soundPlayedIdsRef.current.has(notification.id)) return;
    playNotificationTone(audio);
    soundPlayedIdsRef.current.add(notification.id);
  }, [latestLiveNotification]);

  // Foreground FCM is not routed to onBackgroundMessage. Display it explicitly
  // and acknowledge push-test receipts through the authenticated Firestore SDK.
  useEffect(() => {
    // Nothing can arrive until the visitor has allowed notifications, and the
    // messaging SDK is a download of its own, so it waits for that permission.
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    let active = true;
    let stop: (() => void) | undefined;
    void import('../lib/firebaseMessagingCore').then(async ({ listenForForegroundPush }) => {
      const unsubscribe = await listenForForegroundPush(async (payload) => {
        if (!active || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return;
        const data = payload.data || {};
        // While the app is visible the inbox and its toast already show this
        // message; a system notification would be a second copy to dismiss.
        if (!shouldDisplaySystemNotification({ type: data.type, visibilityState: document.visibilityState })) return;
        const title = payload.notification?.title || data.title || 'الوكيل لخدمات الليموزين';
        const body = payload.notification?.body || data.body || 'لديك تحديث جديد';
        try {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/brand-app-icon.svg',
            tag: data.eventId || data.bookingId || 'alwakeel-foreground-notification',
            data: { url: data.url || '/' }
          });
          if (data.type === 'push_test' && data.receiptRequestId && data.receiptNonce) {
            const { acknowledgePushDisplay } = await import('../lib/firebaseMessaging');
            await acknowledgePushDisplay(data.receiptRequestId, data.receiptNonce, 'foreground');
          }
        } catch (displayError) {
          console.warn('Foreground push could not be displayed/acknowledged:', displayError);
        }
      });
      if (active) stop = unsubscribe;
      else unsubscribe();
    }).catch((error: unknown) => console.warn('Foreground push listener could not start:', error));
    return () => { active = false; stop?.(); };
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setOfflineMode(false);
      setReconnectTick((tick) => tick + 1);
    };
    const handleOffline = () => {
      setOfflineMode(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setLoading(false);
      setError(null);
      setLatestLiveNotification(null);
      return;
    }

    const uid = user.uid;
    setLoading(true);
    setError(null);
    const inboxPath = `customers/${uid}/inbox`;

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void Promise.all([
      import('../lib/firebaseFirestore'),
      import('../lib/notifications'),
    ]).then(([firestore, notificationApi]) => {
      if (cancelled) return;
      unsubscribe = firestore.onSnapshot(
        notificationApi.getNotificationsCollectionRef(uid),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (activeUidRef.current !== uid) return;

          const rawItems = snapshot.docs.map(
            (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as UserNotification
          );
          const sorted = notificationApi.deduplicateAndSortNotifications(rawItems);

          if (!initialSnapshotDoneRef.current) {
            initialSnapshotDoneRef.current = true;
            knownIdsRef.current = new Set(sorted.map((item) => item.id));
          } else {
            const newlyArrived = sorted.find(
              (item) => !item.isRead && !knownIdsRef.current.has(item.id)
            );
            sorted.forEach((item) => knownIdsRef.current.add(item.id));
            if (newlyArrived) {
              setLatestLiveNotification(newlyArrived);
            }
          }

          setNotifications(sorted);
          setOfflineMode(
            typeof navigator !== 'undefined' && !navigator.onLine ? true : false
          );
          setLoading(false);
          setError(null);
        },
        (snapshotErr) => {
          if (activeUidRef.current !== uid) return;
          setLoading(false);
          if (firestore.isOfflineOrNetworkError(snapshotErr)) {
            setOfflineMode(true);
            return;
          }
          setError('تعذر مزامنة الإشعارات حاليًا. تحقق من الصلاحيات أو أعد المحاولة.');
          try {
            firestore.handleFirestoreError(snapshotErr, firestore.OperationType.LIST, inboxPath);
          } catch {
            // Structured FirestoreErrorInfo already logged by handleFirestoreError
          }
        }
      );
    }).catch((loadError: unknown) => {
      if (cancelled) return;
      setLoading(false);
      setError('تعذر تحميل خدمة الإشعارات حاليًا. أعد المحاولة بعد قليل.');
      console.error('Notification service could not be loaded:', loadError);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user, reconnectTick]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications]
  );

  const dismissLiveAlert = useCallback(() => {
    setLatestLiveNotification(null);
  }, []);

  const markAsOpened = useCallback(
    async (notification: UserNotification) => {
      if (!user || notification.openedAt) return;
      try {
        const { markUserNotificationAsOpened } = await import('../lib/notifications');
        await markUserNotificationAsOpened(user.uid, notification);
      } catch (err) {
        if (await isOfflineError(err)) {
          setOfflineMode(true);
          setError('لا يمكن تسجيل فتح الرسالة أثناء انقطاع الاتصال.');
        } else {
          setError('تعذر تسجيل فتح الرسالة.');
        }
      }
    },
    [user]
  );

  const markAsRead = useCallback(
    async (notification: UserNotification) => {
      if (!user || notification.isRead) return;
      try {
        const { markUserNotificationAsRead } = await import('../lib/notifications');
        await markUserNotificationAsRead(user.uid, notification);
        if (latestLiveNotification?.id === notification.id) {
          setLatestLiveNotification(null);
        }
      } catch (err) {
        if (await isOfflineError(err)) {
          setOfflineMode(true);
          setError('لا يمكن تحديث حالة الإشعار أثناء انقطاع الاتصال.');
        } else {
          setError('تعذر تحديث حالة قراءة الإشعار.');
        }
      }
    },
    [user, latestLiveNotification]
  );

  const markAllAsRead = useCallback(async () => {
    if (!user || user.isAnonymous) return;
    try {
      const { markAllUserNotificationsAsRead } = await import('../lib/notifications');
      const result = await markAllUserNotificationsAsRead(user.uid, notifications);
      setLatestLiveNotification(null);
      if (result.failedCount > 0) {
        setError('تعذر تحديث بعض الإشعارات. أعد المحاولة بعد استقرار الاتصال.');
      }
    } catch (err) {
      if (await isOfflineError(err)) {
        setOfflineMode(true);
        setError('لا يمكن تحديث الإشعارات أثناء انقطاع الاتصال.');
      } else {
        setError('تعذر تحديث حالة قراءة الإشعارات.');
      }
    }
  }, [user, notifications]);

  const retryConnection = useCallback(() => {
    setError(null);
    setReconnectTick((tick) => tick + 1);
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      user,
      isRegisteredUser,
      notifications,
      unreadCount,
      loading,
      offlineMode,
      error,
      latestLiveNotification,
      dismissLiveAlert,
      markAsOpened,
      markAsRead,
      markAllAsRead,
      reconnectTick,
      retryConnection,
    }),
    [
      user,
      isRegisteredUser,
      notifications,
      unreadCount,
      loading,
      offlineMode,
      error,
      latestLiveNotification,
      dismissLiveAlert,
      markAsOpened,
      markAsRead,
      markAllAsRead,
      reconnectTick,
      retryConnection,
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside a NotificationProvider.');
  }
  return ctx;
}
