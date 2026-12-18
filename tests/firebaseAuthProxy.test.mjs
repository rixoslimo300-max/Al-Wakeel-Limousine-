import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// The first-party Firebase Auth proxy was retired: authDomain is the canonical
// firebaseapp.com host and the app only starts popup flows. This guard keeps the
// abandoned proxy and its redirect helpers from coming back unnoticed.

const root = process.cwd();

test('the retired same-origin Firebase Auth proxy is gone', () => {
  assert.equal(existsSync(join(root, 'functions/__/auth/[[path]].js')), false);
});

test('the app starts only popup auth flows', () => {
  const googleAuth = readFileSync(join(root, 'src/lib/googleAuth.ts'), 'utf8');
  assert.doesNotMatch(googleAuth, /getRedirectResult|signInWithRedirect|usesFirstPartyAuthRedirect/);
  assert.match(googleAuth, /signInWithPopup/);
});
