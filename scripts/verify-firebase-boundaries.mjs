import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../src/lib/firebaseApp.ts');
const auth = read('../src/lib/firebaseAuth.ts');
const firestore = read('../src/lib/firebaseFirestore.ts');
const facade = read('../src/lib/firebase.ts');
const messaging = read('../src/lib/firebaseMessaging.ts');
const googleAuth = read('../src/lib/googleAuth.ts');
const pushControl = read('../src/components/PushNotificationControl.tsx');

// Enforce one-way dependency direction and prevent auth-only entry points
// from accidentally importing the compatibility facade (and Firestore).
assert.doesNotMatch(app, /firebase\/(?:auth|firestore)/, 'Firebase app core must not import Auth or Firestore');
assert.doesNotMatch(auth, /firebase\/firestore|firebaseFirestore/, 'Firebase Auth module must not depend on Firestore');
assert.match(auth, /from ['"]\.\/firebaseApp['"]/, 'Firebase Auth must share the central Firebase app');
assert.match(firestore, /from ['"]\.\/firebaseAuth['"]/, 'Firestore diagnostics must use the shared Auth instance');
assert.match(firestore, /from ['"]\.\/firebaseApp['"]/, 'Firestore must use the shared Firebase app');
assert.match(facade, /from ['"]\.\/firebaseAuth['"]/, 'Compatibility facade must preserve Auth exports');
assert.match(facade, /from ['"]\.\/firebaseFirestore['"]/, 'Compatibility facade must preserve Firestore exports');
assert.match(googleAuth, /from ['"]\.\/firebaseAuth['"]/, 'Google auth flow must import Auth directly');
assert.doesNotMatch(googleAuth, /from ['"]\.\/firebase['"]/, 'Google auth flow must not import the combined facade');
assert.match(pushControl, /from ['"]\.\.\/lib\/firebaseAuth['"]/, 'Push UI auth observer must import Auth directly');
assert.doesNotMatch(pushControl, /from ['"]\.\.\/lib\/firebase['"]/, 'Push UI must not pull the combined facade into its entry chunk');
assert.match(messaging, /from ['"]\.\/firebaseAuth['"]/, 'Messaging must use the shared Auth instance');
assert.match(messaging, /from ['"]\.\/firebaseFirestore['"]/, 'Messaging must use the shared Firestore instance');
assert.doesNotMatch(messaging, /from ['"]\.\/firebase['"]/, 'Messaging must not import the compatibility facade');

console.log('Firebase module-boundary verification passed.');
