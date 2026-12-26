import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVATE_GRACE_MS,
  HIDDEN_BEFORE_SWAP_MS,
  createUpdateController,
  shouldApplyUpdate,
  type ReloadReason,
  type UpdateEnv,
} from '../src/lib/appUpdate';

interface Harness {
  state: {
    now: number;
    hidden: boolean;
    held: boolean;
    reloads: ReloadReason[];
    logs: ReloadReason[];
    activated: number;
  };
  controller: ReturnType<typeof createUpdateController>;
  /** Moves the clock forward, running every timer that falls due. */
  advance: (ms: number) => void;
  /** Moves the clock forward without running anything (a frozen background timer). */
  jump: (ms: number) => void;
}

const harness = (thresholdMs: number = HIDDEN_BEFORE_SWAP_MS): Harness => {
  const state = {
    now: 0,
    hidden: false,
    held: false,
    reloads: [] as ReloadReason[],
    logs: [] as ReloadReason[],
    activated: 0,
  };
  const timers: Array<{ at: number; run: () => void; id: number }> = [];
  let nextId = 1;
  const env: UpdateEnv = {
    now: () => state.now,
    hidden: () => state.hidden,
    held: () => state.held,
    reload: (reason) => { state.reloads.push(reason); },
    activateWaiting: () => { state.activated += 1; },
    schedule: (run, delayMs) => {
      const id = nextId;
      nextId += 1;
      timers.push({ at: state.now + delayMs, run, id });
      return id;
    },
    cancel: (handle) => {
      const index = timers.findIndex((timer) => timer.id === handle);
      if (index >= 0) timers.splice(index, 1);
    },
    log: (reason) => { state.logs.push(reason); },
    note: () => {},
    thresholdMs,
  };
  const advance = (ms: number): void => {
    const target = state.now + ms;
    for (;;) {
      const due = timers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      timers.splice(timers.indexOf(due), 1);
      state.now = due.at;
      due.run();
    }
    state.now = target;
  };
  return { state, controller: createUpdateController(env), advance, jump: (ms) => { state.now += ms; } };
};

test('the rule itself: only a build that has waited out a real absence is applied', () => {
  const threshold = HIDDEN_BEFORE_SWAP_MS;
  assert.equal(shouldApplyUpdate({ pending: false, held: false, hiddenForMs: threshold * 2 }, threshold), false);
  assert.equal(shouldApplyUpdate({ pending: true, held: true, hiddenForMs: threshold * 2 }, threshold), false);
  assert.equal(shouldApplyUpdate({ pending: true, held: false, hiddenForMs: threshold - 1 }, threshold), false);
  assert.equal(shouldApplyUpdate({ pending: true, held: false, hiddenForMs: threshold }, threshold), true);
});

test('a ready update never reloads while the page is on screen', () => {
  const { state, controller, advance } = harness();
  controller.markReady();
  // The reader keeps the page in front of them for a long time, however still
  // the page is: nothing is swapped.
  advance(30 * 60 * 1000);
  assert.deepEqual(state.reloads, []);
  assert.equal(state.activated, 0);
  assert.equal(controller.isPending(), true);
});

test('the build is swapped in once the app has been out of sight long enough', () => {
  const { state, controller, advance } = harness();
  controller.markReady();
  state.hidden = true;
  controller.onHidden();
  advance(HIDDEN_BEFORE_SWAP_MS - 1);
  assert.deepEqual(state.reloads, [], 'not before the app has been away long enough');
  advance(1);
  assert.equal(state.activated, 1, 'the parked worker is asked to step aside first');
  assert.deepEqual(state.reloads, [], 'the reload waits for the worker to activate');
  advance(ACTIVATE_GRACE_MS);
  assert.deepEqual(state.reloads, ['update-hidden']);
  assert.deepEqual(state.logs, ['update-hidden']);
  assert.equal(controller.isPending(), false);
});

test('a glance at another app never swaps the build', () => {
  const { state, controller, advance } = harness();
  controller.markReady();
  state.hidden = true;
  controller.onHidden();
  advance(45 * 1000);
  state.hidden = false;
  controller.onVisible();
  advance(10 * 60 * 1000);
  assert.deepEqual(state.reloads, [], 'coming straight back leaves the page as it was');
  assert.equal(controller.isPending(), true);

  // The next real absence is what applies it.
  state.hidden = true;
  controller.onHidden();
  advance(HIDDEN_BEFORE_SWAP_MS);
  advance(ACTIVATE_GRACE_MS);
  assert.deepEqual(state.reloads, ['update-hidden']);
});

test('a long absence whose background timer never ran is applied on the way back in', () => {
  const { state, controller, advance, jump } = harness();
  controller.markReady();
  state.hidden = true;
  controller.onHidden();
  // The device suspended the page: no timer ran, then the app is opened again.
  jump(HIDDEN_BEFORE_SWAP_MS + 60_000);
  state.hidden = false;
  controller.onVisible();
  advance(ACTIVATE_GRACE_MS);
  assert.deepEqual(state.reloads, ['update-return']);
});

test('a booking form in progress holds the swap until it is closed', () => {
  const { state, controller, advance } = harness();
  state.held = true;
  controller.markReady();
  state.hidden = true;
  controller.onHidden();
  advance(HIDDEN_BEFORE_SWAP_MS * 2);
  assert.deepEqual(state.reloads, [], 'the customer is filling in the form');

  state.held = false;
  controller.setHold(() => false);
  advance(ACTIVATE_GRACE_MS);
  assert.deepEqual(state.reloads, ['update-hidden']);
});

test('nothing is swapped when no update is ready', () => {
  const { state, controller, advance } = harness();
  state.hidden = true;
  controller.onHidden();
  advance(HIDDEN_BEFORE_SWAP_MS * 3);
  assert.deepEqual(state.reloads, []);
  assert.equal(state.activated, 0);
});

test('one update is applied once, however many times it is noticed', () => {
  const { state, controller, advance } = harness();
  controller.markReady();
  controller.markReady();
  state.hidden = true;
  controller.onHidden();
  advance(HIDDEN_BEFORE_SWAP_MS);
  advance(ACTIVATE_GRACE_MS);
  controller.markReady();
  advance(ACTIVATE_GRACE_MS);
  assert.deepEqual(state.reloads, ['update-hidden']);
});
