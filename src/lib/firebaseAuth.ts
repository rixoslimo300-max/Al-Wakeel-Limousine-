import {
  getAuth,
  connectAuthEmulator,
  onIdTokenChanged,
  GoogleAuthProvider,
  linkWithPopup,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { app } from './firebaseApp';

// Auth is isolated from Firestore so auth-only entry points do not pull
// the database SDK into their dependency graph.
export type { User } from 'firebase/auth';

export const auth = getAuth(app);

// Emulator routing is deliberately opt-in AND development-only. A production
// bundle can never be redirected to a local emulator by a public env flag.
const viteEnv = (import.meta as ImportMeta & { env?: ImportMetaEnv }).env;
if (viteEnv?.DEV && viteEnv.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

export const googleProvider = new GoogleAuthProvider();

export {
  linkWithPopup,
  onIdTokenChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
};
