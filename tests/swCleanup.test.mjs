// The cleanup script runs on every service worker update. It used to delete
// every cache whose name did not start with the current build's cache id, and
// the on-demand image cache (al-wakeel-images-v1) is not one of those: each
// release wiped up to 80 images a customer had already downloaded. These tests
// run the real activate handler against a fake CacheStorage, so a change that
// starts deleting the image cache again fails here.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const cleanupSource = readFileSync(join(process.cwd(), 'public/sw-cleanup.js'), 'utf8');
const viteConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');

const CURRENT_PRECACHE = 'al-wakeel-limousine-v20261219c-precache';
const IMAGE_CACHE = 'al-wakeel-images-v1';

function loadCleanup(existingCaches) {
  const deleted = [];
  const listeners = new Map();
  const skipped = [];
  const self = {
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    skipWaiting() {
      skipped.push(true);
    },
  };
  const caches = {
    keys: async () => existingCaches.slice(),
    delete: async (key) => {
      deleted.push(key);
      return true;
    },
  };
  vm.runInContext(cleanupSource, vm.createContext({ self, caches }), { filename: 'sw-cleanup.js' });
  return { listeners, deleted, skipped };
}

async function runActivate(existingCaches) {
  const harness = loadCleanup(existingCaches);
  const activate = harness.listeners.get('activate');
  assert.equal(typeof activate, 'function', 'sw-cleanup.js must register an activate listener');
  let waited = null;
  activate({ waitUntil(promise) { waited = promise; } });
  assert.ok(waited && typeof waited.then === 'function', 'activate must wait for the cleanup promise');
  await waited;
  return harness;
}

test('a new worker keeps the on-demand image cache instead of deleting it', async () => {
  const { deleted } = await runActivate([CURRENT_PRECACHE, IMAGE_CACHE]);
  assert.deepEqual(deleted, [], 'the image cache must survive a service worker update');
});

test('a new worker still deletes caches left by older builds', async () => {
  const { deleted } = await runActivate([
    CURRENT_PRECACHE,
    IMAGE_CACHE,
    'al-wakeel-limousine-v20261219b-precache',
    'workbox-precache-v2',
  ]);
  assert.deepEqual(
    deleted.sort(),
    ['al-wakeel-limousine-v20261219b-precache', 'workbox-precache-v2'],
    'only the caches this build does not read from may be deleted',
  );
});

test('a parked build still takes over when the page asks it to', () => {
  const { listeners, skipped } = loadCleanup([]);
  const message = listeners.get('message');
  assert.equal(typeof message, 'function', 'sw-cleanup.js must keep the skip-waiting message handler');
  message({ data: { type: 'SKIP_WAITING' } });
  assert.equal(skipped.length, 1);
});

test('the cleanup keep-list follows the runtime image cache in vite.config.ts', () => {
  const runtimeImageCache = /request\.destination === 'image'[\s\S]*?cacheName: '([^']+)'/.exec(viteConfig)?.[1];
  assert.equal(runtimeImageCache, IMAGE_CACHE, 'the runtime image cache name changed; update this test and the cleanup keep-list together');
  assert.ok(cleanupSource.includes(runtimeImageCache), 'sw-cleanup.js must keep the cache the build fills with images');
  assert.match(cleanupSource, /al-wakeel-limousine-v\d+[a-z]*-?/, 'sw-cleanup.js must keep the current precache');
});
