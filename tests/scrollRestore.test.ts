import assert from 'node:assert/strict';
import test from 'node:test';
import {
  driveScrollRestore,
  reloadKeepingPlace,
  savePlaceForReload,
  takeSavedPlace,
  type RestorePlan,
  type ScrollStorage,
} from '../src/lib/scrollRestore';

const memoryStorage = () => {
  const values = new Map<string, string>();
  const storage: ScrollStorage & { values: Map<string, string> } = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    values,
  };
  return storage;
};

const plan = (overrides: Partial<RestorePlan> = {}) => {
  const state = { y: 0, height: 2000, viewport: 800, clock: 0, calls: [] as number[] };
  const timers: Array<() => void> = [];
  const restorePlan: RestorePlan = {
    targetY: 6000,
    pageHeight: () => state.height,
    viewportHeight: () => state.viewport,
    scrollY: () => state.y,
    scrollTo: (y) => { state.y = y; state.calls.push(y); },
    now: () => state.clock,
    schedule: (run) => { timers.push(run); },
    ...overrides,
  };
  const runTimers = (limit = 50) => {
    for (let i = 0; i < limit && timers.length > 0; i += 1) {
      state.clock += 100;
      const next = timers.shift();
      next?.();
    }
  };
  return { state, restorePlan, runTimers, timers };
};

test('a reload that saved the reader place hands the same offset back', () => {
  const storage = memoryStorage();
  assert.equal(savePlaceForReload(storage, '/', 6200, 1_000), true);
  assert.equal(takeSavedPlace(storage, '/', 1_200), 6200);
  // The entry is spent: an ordinary reload afterwards is never taken over.
  assert.equal(takeSavedPlace(storage, '/', 1_200), null);
});

test('a place saved for another address is dropped, not restored', () => {
  const storage = memoryStorage();
  savePlaceForReload(storage, '/services', 900, 1_000);
  assert.equal(takeSavedPlace(storage, '/', 1_200), null);
});

test('an old place is dropped so a later reload starts normally', () => {
  const storage = memoryStorage();
  savePlaceForReload(storage, '/', 6200, 1_000);
  assert.equal(takeSavedPlace(storage, '/', 60_000), null);
});

test('unreadable, empty and unavailable storage never throws and never restores', () => {
  const storage = memoryStorage();
  storage.setItem('aw:update-reload-scroll', 'not json');
  assert.equal(takeSavedPlace(storage, '/', 1_000), null);
  assert.equal(takeSavedPlace(null, '/', 1_000), null);
  const throwing: ScrollStorage = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
    removeItem: () => { throw new Error('blocked'); },
  };
  assert.equal(savePlaceForReload(throwing, '/', 100, 1_000), false);
  assert.equal(takeSavedPlace(throwing, '/', 1_000), null);
  assert.equal(takeSavedPlace(memoryStorage(), '/', 1_000), null);
});

test('a saved offset of zero is not a place worth restoring', () => {
  const storage = memoryStorage();
  savePlaceForReload(storage, '/', 0, 1_000);
  assert.equal(takeSavedPlace(storage, '/', 1_200), null);
});

test('the restore waits for the page to be tall enough before it scrolls', () => {
  const { state, restorePlan, runTimers, timers } = plan({ targetY: 6000 });
  driveScrollRestore(restorePlan);
  runTimers(2);
  assert.deepEqual(state.calls, [], 'nothing is scrolled while the page is too short');
  state.height = 6000 + state.viewport;
  runTimers(1);
  assert.deepEqual(state.calls, [6000]);
  assert.equal(timers.length, 3, 'the settle looks are queued once, nothing loops');
});

test('the restore still lands at the timeout when the page never grows', () => {
  const { state, restorePlan, runTimers } = plan({ targetY: 6000, timeoutMs: 500 });
  driveScrollRestore(restorePlan);
  runTimers(10);
  assert.deepEqual(state.calls, [6000]);
});

test('the settle look puts the reader back if the browser moved them, and leaves them alone if they scrolled away', () => {
  const { state, restorePlan, runTimers } = plan({ targetY: 6000 });
  state.height = 8000;
  driveScrollRestore(restorePlan);
  runTimers(1);
  assert.deepEqual(state.calls, [6000]);
  state.y = 5900; // the browser clamped or re-laid the page
  runTimers(1);
  assert.deepEqual(state.calls, [6000, 6000]);

  const second = plan({ targetY: 6000 });
  second.state.height = 8000;
  driveScrollRestore(second.restorePlan);
  second.runTimers(1);
  second.state.y = 400; // the reader scrolled somewhere else themselves
  second.runTimers(1);
  assert.deepEqual(second.state.calls, [6000]);
});

test('a reload writes the place down before it reloads', () => {
  const storage = memoryStorage();
  let reloads = 0;
  const target = {
    sessionStorage: storage,
    scrollY: 4321,
    location: { pathname: '/', search: '', reload: () => { reloads += 1; } },
  };
  reloadKeepingPlace(target, 5_000);
  assert.equal(reloads, 1);
  assert.equal(takeSavedPlace(storage, '/', 5_100), 4321);
});

test('a reload still happens when storage is unavailable', () => {
  let reloads = 0;
  reloadKeepingPlace({
    sessionStorage: null,
    scrollY: 1200,
    location: { pathname: '/', search: '', reload: () => { reloads += 1; } },
  }, 5_000);
  assert.equal(reloads, 1);
});

test('the reader is put back again when late content moves the page', () => {
  const { state, restorePlan, runTimers } = plan({ targetY: 6000 });
  state.height = 9000;
  driveScrollRestore(restorePlan);
  runTimers(1);
  assert.deepEqual(state.calls, [6000]);
  // A late layout shift moved the reader slightly; the bounded settle pass
  // corrects this without taking over a deliberate scroll by the reader.
  state.y = 5800;
  runTimers(3);
  assert.deepEqual(state.calls, [6000, 6000], 'put back once, then left alone');
});
