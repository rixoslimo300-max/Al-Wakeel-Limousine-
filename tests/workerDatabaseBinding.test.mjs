import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import worker, { firestoreDatabase } from '../workers/booking-reminders/worker.js';

/**
 * A Worker without its database binding used to fall back to "(default)" and
 * write every booking into a database the panel never reads, while the customer
 * saw a successful request. The binding is required now: the request is refused
 * and /health names the database it uses.
 */

const HEALTH_URL = 'https://worker.example/health';
const serviceAccount = JSON.stringify({ client_email: 'worker@demo.iam.gserviceaccount.com', private_key: 'not-a-real-key' });

test('a missing database binding is an error, never a silent fallback', () => {
  for (const value of [undefined, null, '', '   ']) {
    assert.throws(() => firestoreDatabase({ FIRESTORE_DATABASE_ID: value }), (error) => {
      assert.equal(error.code, 'firestore_database_id_missing');
      return true;
    });
  }
  assert.throws(() => firestoreDatabase({}), (error) => error.code === 'firestore_database_id_missing');
});

test('the configured database is what every Firestore path is built from', () => {
  assert.equal(firestoreDatabase({ FIRESTORE_DATABASE_ID: 'named-db' }), 'named-db');
  assert.equal(firestoreDatabase({ FIRESTORE_DATABASE_ID: ' named-db ' }), 'named-db');
});

test('the Worker source never falls back to the default database', () => {
  const source = readFileSync(join(process.cwd(), 'workers/booking-reminders/worker.js'), 'utf8');
  assert.doesNotMatch(source, /FIRESTORE_DATABASE_ID\s*\|\|/, 'no path may fall back when the binding is missing');
  assert.doesNotMatch(source, /databases\/\(default\)/, 'no path may hard-code the default database');
});

test('wrangler.toml ships the database id as a plain, non-secret variable', () => {
  const toml = readFileSync(join(process.cwd(), 'workers/booking-reminders/wrangler.toml'), 'utf8');
  const match = toml.match(/^\s*FIRESTORE_DATABASE_ID\s*=\s*"([^"]+)"\s*$/m);
  assert.ok(match, 'FIRESTORE_DATABASE_ID must be declared under [vars]');
  assert.ok(match[1].trim().length > 0 && match[1] !== '(default)',
    'the declared database must be the named database the panel reads');
  assert.match(toml, /^\[vars\]$/m, 'the value must be a plain var, not a secret binding');
});

test('/health refuses to report healthy without the binding and names the database', async () => {
  const withoutBinding = await worker.fetch(new Request(HEALTH_URL), { FIREBASE_PROJECT_ID: 'demo-project' });
  assert.equal(withoutBinding.status, 503);
  const missing = await withoutBinding.json();
  assert.equal(missing.ok, false);
  assert.equal(missing.databaseId, null);
  assert.equal(missing.error, 'firestore_database_id_missing');

  const withBinding = await worker.fetch(new Request(HEALTH_URL), {
    FIREBASE_PROJECT_ID: 'demo-project',
    FIRESTORE_DATABASE_ID: 'ai-studio-b275346b-7a44-492c-932b-7c87a20b5557',
    FIREBASE_SERVICE_ACCOUNT_JSON: serviceAccount,
  });
  assert.equal(withBinding.status, 200);
  const healthy = await withBinding.json();
  assert.equal(healthy.ok, true);
  assert.equal(healthy.databaseId, 'ai-studio-b275346b-7a44-492c-932b-7c87a20b5557');
});
