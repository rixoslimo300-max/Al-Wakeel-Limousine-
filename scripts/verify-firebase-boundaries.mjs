import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../src/lib/firebaseApp.ts');
const auth = read('../src/lib/firebaseAuth.ts');
const firestore = read('../src/lib/firebaseFirestore.ts');
const facade = read('../src/lib/firebase.ts');
const messaging = read('../src/lib/firebaseMessaging.ts');
const googleAuth = read('../src/lib/googleAuth.ts');
const pushControl = read('../src/components/PushNotificationControl.tsx');
const notificationContext = read('../src/contexts/NotificationContext.tsx');
const notificationCenter = read('../src/components/NotificationCenter.tsx');
const navbar = read('../src/components/Navbar.tsx');
const messagingCore = read('../src/lib/firebaseMessagingCore.ts');

assert.doesNotMatch(app, /firebase\/(?:auth|firestore)/, 'Firebase app core must not import Auth or Firestore');
assert.doesNotMatch(auth, /firebase\/firestore|firebaseFirestore/, 'Firebase Auth module must not depend on Firestore');
assert.match(auth, /from ['"]\.\/firebaseApp['"]/, 'Firebase Auth must share the central Firebase app');
assert.match(firestore, /from ['"]\.\/firebaseAuth['"]/, 'Firestore diagnostics must use the shared Auth instance');
assert.match(firestore, /from ['"]\.\/firebaseApp['"]/, 'Firestore must use the shared Firebase app');
assert.match(facade, /from ['"]\.\/firebaseAuth['"]/, 'Compatibility facade must preserve Auth exports');
assert.match(facade, /from ['"]\.\/firebaseFirestore['"]/, 'Compatibility facade must preserve Firestore exports');
assert.match(googleAuth, /from ['"]\.\/firebaseAuth['"]/, 'Google auth flow must import Auth directly');
assert.doesNotMatch(googleAuth, /from ['"]\.\/firebase['"]/, 'Google auth flow must not import the combined facade');
assert.doesNotMatch(pushControl, /from ['"]\.\.\/lib\/firebaseAuth['"]|from ['"]firebase\/auth['"]/, 'Push controls must consume the shared session context, not initialize Auth in the shell');
assert.match(messaging, /from ['"]\.\/firebaseAuth['"]/, 'Messaging must use the shared Auth instance');
assert.match(messaging, /from ['"]\.\/firebaseFirestore['"]/, 'Messaging must use the shared Firestore instance');
assert.doesNotMatch(messaging, /from ['"]\.\/firebase['"]/, 'Messaging must not import the compatibility facade');
assert.doesNotMatch(messagingCore, /firebase\/(?:auth|firestore)|firebaseFirestore/, 'Foreground messaging transport must not depend on Auth or Firestore');
assert.doesNotMatch(notificationContext, /from ['"][^'"]*(?:firebaseFirestore|lib\/notifications)['"]/, 'Global notification context must defer Firestore-backed notification code');
assert.match(notificationContext, /import\(['"]\.\.\/lib\/notifications['"]\)/, 'Notification context must load notification operations on demand');
assert.match(notificationCenter, /from ['"]\.\.\/lib\/notificationPresentation['"]/, 'Notification UI must use presentation-only helpers');
assert.doesNotMatch(notificationCenter, /from ['"]\.\.\/lib\/notifications['"]/, 'Notification UI must not pull Firestore-backed operations into the shell');
assert.doesNotMatch(navbar, /from ['"]\.\.\/lib\/(?:firebase|notifications)['"]/, 'Navbar must not statically import Firebase facade or Firestore-backed notification operations');
assert.doesNotMatch(navbar, /from ['"]\.\.\/lib\/(?:firebaseAuth|googleAuth)['"]|from ['"]firebase\/auth['"]/, 'Navbar must defer Firebase Auth and Google OAuth runtime imports');
assert.doesNotMatch(notificationContext, /import\s+\{[^}]*onIdTokenChanged/, 'Notification context must dynamically load the Firebase Auth observer');
assert.match(notificationContext, /import\(['"]\.\.\/lib\/firebaseAuth['"]\)/, 'Notification context must defer Firebase Auth initialization');


function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const sourceRoot = new URL('../src/', import.meta.url);
const sourceFiles = walk(sourceRoot.pathname);
const legacyFacadeConsumers = sourceFiles.filter((path) => {
  if (path.endsWith('/firebase.ts')) return false;
  return /from ['"][^'"]*lib\/firebase['"]/.test(readFileSync(path, 'utf8'));
});
assert.deepEqual(legacyFacadeConsumers, [], 'All application modules must import Firebase Auth or Firestore explicitly; facade is compatibility-only');

const directFirestoreImports = sourceFiles.filter((path) => {
  if (path.endsWith('/firebaseFirestore.ts')) return false;
  return /from ['"]firebase\/firestore['"]/.test(readFileSync(path, 'utf8'));
});
assert.deepEqual(directFirestoreImports, [], 'Firestore SDK imports must be centralized in firebaseFirestore.ts');

console.log('Firebase module-boundary verification passed: shared app singleton, isolated Auth, centralized Firestore, and no application imports through the legacy facade.');
