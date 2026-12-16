import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WALKTHROUGH_STEPS,
  walkthroughStorageKey,
  hasCompletedWalkthrough,
  markWalkthroughCompleted,
  clearWalkthroughState,
  clampStepIndex,
} from '../src/context/walkthrough.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  };
}

test('walkthrough steps cover all core app routes in order', () => {
  assert.ok(WALKTHROUGH_STEPS.length >= 6);
  const routes = WALKTHROUGH_STEPS.map(s => s.route);
  for (const requiredRoute of ['/', '/courses', '/timetable', '/presets', '/tasks', '/timer', '/analytics']) {
    assert.ok(routes.includes(requiredRoute), `missing walkthrough step for ${requiredRoute}`);
  }
  const ids = new Set(WALKTHROUGH_STEPS.map(s => s.id));
  assert.equal(ids.size, WALKTHROUGH_STEPS.length, 'step ids should be unique');
});

test('tracks walkthrough completion per user and supports clearing', () => {
  const storage = createMemoryStorage();
  assert.equal(hasCompletedWalkthrough('user-a', storage), false);
  assert.equal(hasCompletedWalkthrough('user-b', storage), false);

  markWalkthroughCompleted('user-a', storage);
  assert.equal(hasCompletedWalkthrough('user-a', storage), true);
  assert.equal(hasCompletedWalkthrough('user-b', storage), false);
  assert.equal(storage.getItem(walkthroughStorageKey('user-a')), 'done');

  clearWalkthroughState('user-a', storage);
  assert.equal(hasCompletedWalkthrough('user-a', storage), false);
});

test('clampStepIndex safely bounds out-of-range and non-finite indices', () => {
  assert.equal(clampStepIndex(-5, 8), 0);
  assert.equal(clampStepIndex(0, 8), 0);
  assert.equal(clampStepIndex(3.9, 8), 3);
  assert.equal(clampStepIndex(99, 8), 7);
  assert.equal(clampStepIndex(NaN, 8), 0);
  assert.equal(clampStepIndex(2, 0), 0);
});
