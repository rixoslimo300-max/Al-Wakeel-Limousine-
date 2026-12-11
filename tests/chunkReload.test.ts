import assert from 'node:assert/strict';
import test from 'node:test';
import { isStaleChunkError, reloadOnceForStaleChunk } from '../src/lib/chunkReload';

const memoryStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
};

test('recognises stale lazy-chunk failures across browsers and ignores ordinary errors', () => {
  assert.equal(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/BookingModal-abc.js')), true);
  assert.equal(isStaleChunkError(new TypeError('error loading dynamically imported module')), true);
  assert.equal(isStaleChunkError(new TypeError('Importing a module script failed.')), true);
  assert.equal(isStaleChunkError(new Error('Unable to preload CSS for /assets/index.css')), true);
  assert.equal(isStaleChunkError(new Error('Cannot read properties of undefined')), false);
  assert.equal(isStaleChunkError(null), false);
});

test('reloads once per guard window so a real outage cannot loop', () => {
  const storage = memoryStorage();
  let reloads = 0;
  const reload = () => { reloads += 1; };
  assert.equal(reloadOnceForStaleChunk(storage, 1_000_000, reload), true);
  assert.equal(reloadOnceForStaleChunk(storage, 1_030_000, reload), false);
  assert.equal(reloadOnceForStaleChunk(storage, 1_061_000, reload), true);
  assert.equal(reloads, 2);
});

test('never reloads when session storage is unavailable', () => {
  let reloads = 0;
  assert.equal(reloadOnceForStaleChunk(null, Date.now(), () => { reloads += 1; }), false);
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
  assert.equal(reloadOnceForStaleChunk(throwing, Date.now(), () => { reloads += 1; }), false);
  assert.equal(reloads, 0);
});
