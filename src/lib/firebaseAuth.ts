import {
  getAuth,
  onIdTokenChanged,
  GoogleAuthProvider,
  linkWithPopup,
  onIdTokenChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { app } from './firebaseApp';

// Auth is isolated from Firestore so auth-only entry points do not pull
// the database SDK into their dependency graph.
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export {
  linkWithPopup,
  signInAnonymously,
  signInWithPopup,
  signOut,
};
