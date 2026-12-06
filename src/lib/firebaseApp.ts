import { initializeApp } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';

// Keep one Firebase app instance for Auth, Firestore and Messaging.
// All SDK services must obtain this same app to preserve existing sessions.
export const app = initializeApp(firebaseConfig);
