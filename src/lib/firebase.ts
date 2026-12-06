// Backward-compatible Firebase service facade.
// New code should import from firebaseAuth or firebaseFirestore directly.
// Keeping this facade prevents a flag-day migration and protects legacy consumers.
export { app } from './firebaseApp';
export {
  auth,
  googleProvider,
  linkWithPopup,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from './firebaseAuth';
export {
  db,
  OperationType,
  isOfflineOrNetworkError,
  handleFirestoreError,
  testConnection,
  collection,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDocFromServer,
  runTransaction,
} from './firebaseFirestore';
export type { FirestoreErrorInfo } from './firebaseFirestore';
