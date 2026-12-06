import { auth, type User } from './firebaseAuth';
import { db, doc, setDoc } from './firebaseFirestore';

export function startPresenceTracking(initialUser: User): () => void {
  let stopped = false;

  const writePresence = async () => {
    const currentUser = auth.currentUser?.uid === initialUser.uid ? auth.currentUser : initialUser;
    const now = new Date().toISOString();
    await setDoc(doc(db, 'userPresence', initialUser.uid), {
      uid: initialUser.uid,
      displayName: (currentUser.displayName || (currentUser.isAnonymous ? 'زائر الوكيل' : currentUser.email?.split('@')[0]) || 'عميل الوكيل').slice(0, 80),
      isAnonymous: currentUser.isAnonymous,
      lastSeenAt: now,
    }, { merge: true });
  };

  const heartbeat = () => {
    if (stopped) return;
    void writePresence().catch((error: unknown) => {
      console.warn('Presence heartbeat deferred:', error);
    });
  };

  heartbeat();
  const intervalId = window.setInterval(heartbeat, 60_000);
  const onVisibilityChange = () => heartbeat();
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    stopped = true;
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
