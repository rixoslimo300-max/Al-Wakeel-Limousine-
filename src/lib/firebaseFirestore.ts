import {
  getFirestore,
  initializeFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  runTransaction,
  collection,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  enableNetwork,
  disableNetwork,
  setLogLevel,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import { auth } from './firebaseAuth';
import { app } from './firebaseApp';
import firebaseConfig from '../../firebase-applet-config.json';

// Preserve the production database ID, cache, fallback and network handling.
setLogLevel('silent');

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export type { WriteBatch };

export const db = createFirestoreInstance();

// Emulator routing is opt-in and development-only; never activated in production.
const viteEnv = (import.meta as ImportMeta & { env?: ImportMetaEnv }).env;
if (viteEnv?.DEV && viteEnv.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string;
      email?: string | null;
    }[];
  };
}

export function isOfflineOrNetworkError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code?.toLowerCase() || '';
  return (
    code === 'unavailable' ||
    code === 'auth/network-request-failed' ||
    msg.includes('unavailable') ||
    msg.includes('offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('failed to fetch')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

if (typeof window !== 'undefined') {
  if (!navigator.onLine) disableNetwork(db).catch(() => {});
  window.addEventListener('offline', () => disableNetwork(db).catch(() => {}));
  window.addEventListener('online', () => enableNetwork(db).catch(() => {}));
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isOfflineOrNetworkError(error)) {
      disableNetwork(db).catch(() => {});
      console.warn('Firestore operating in offline cache mode:', error instanceof Error ? error.message : error);
      return false;
    }
    return true;
  }
}

export {
  collection, getDocs, setDoc, addDoc, updateDoc, deleteDoc, writeBatch, query, where,
  orderBy, limit, onSnapshot, doc, getDocFromServer, runTransaction,
};
