// Run with: node tests/swaps.test.js
const assert = require('assert');
const S = require('../addons/machine-busy-swap/swaps.js');
const { createSuite } = require('../scripts/test-support');
const { test: t, finish } = createSuite();

t('guesses muscle groups', () => {
  assert.strictEqual(S.guessMuscle('Bench Press'), 'chest');
  assert.strictEqual(S.guessMuscle('Romanian Deadlift'), 'hamstrings'); // not "back"
  assert.strictEqual(S.guessMuscle('Leg Curl'), 'hamstrings');          // not "biceps"
  assert.strictEqual(S.guessMuscle('Overhead Press'), 'shoulders');     // not "chest"
  assert.strictEqual(S.guessMuscle('Lat Pulldown'), 'back');
  assert.strictEqual(S.guessMuscle('Barbell Squat'), 'quads');
  assert.strictEqual(S.guessMuscle('Tricep Pushdown'), 'triceps');
  assert.strictEqual(S.guessMuscle('Hammer Curl'), 'biceps');
  assert.strictEqual(S.guessMuscle('Underwater basket weaving'), null);
});
t('never suggests the busy exercise itself', () => {
  const r = S.alternatives('Lat Pulldown');
  assert.ok(r.options.length > 0);
  assert.ok(!r.options.some((o) => o.name === 'Lat Pulldown'));
});
t('different equipment is listed first', () => {
  const r = S.alternatives('Lat Pulldown', null, 3);
  assert.ok(r.options.every((o) => o.equipment !== 'machine'));
});
t('unknown exercise returns no options unless muscle is chosen', () => {
  assert.strictEqual(S.alternatives('Mystery Move').options.length, 0);
  assert.ok(S.alternatives('Mystery Move', 'chest').options.length > 0);
});
t('every muscle group has at least 4 options', () => {
  Object.keys(S.SWAPS).forEach((m) => assert.ok(S.SWAPS[m].length >= 4, m));
});
finish();
