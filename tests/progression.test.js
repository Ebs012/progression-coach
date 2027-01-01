// Run with: node tests/progression.test.js   (no dependencies)
const assert = require('assert');
const P = require('../src/progression.js');
const { createSuite } = require('../scripts/test-support');
const { test: t, finish } = createSuite();

const ex = { repMin: 8, repMax: 12, targetSets: 3, increment: 2.5 };
const log = (weight, sets) => ({ weight, sets });

t('no logs -> new', () => {
  assert.strictEqual(P.suggest(ex, []).status, 'new');
});
t('all sets at top of range -> increase weight', () => {
  const r = P.suggest(ex, [log(60, [12, 12, 12])]);
  assert.strictEqual(r.status, 'increase_weight');
  assert.deepStrictEqual(r.next, { weight: 62.5, sets: 3, reps: 8 });
});
t('inside range but not top -> add reps', () => {
  const r = P.suggest(ex, [log(60, [10, 9, 8])]);
  assert.strictEqual(r.status, 'add_reps');
  assert.strictEqual(r.next.reps, 9);
  assert.strictEqual(r.next.weight, 60);
});
t('fewer sets than target -> add a set', () => {
  const r = P.suggest(ex, [log(60, [12, 12])]);
  assert.strictEqual(r.status, 'add_set');
  assert.strictEqual(r.next.sets, 3);
});
t('below range once -> repeat', () => {
  const r = P.suggest(ex, [log(60, [8, 7, 5])]);
  assert.strictEqual(r.status, 'repeat');
});
t('below range twice at same weight -> deload 10%', () => {
  const r = P.suggest(ex, [log(60, [6, 5, 5]), log(60, [7, 5, 4])]);
  assert.strictEqual(r.status, 'deload');
  assert.strictEqual(r.next.weight, 55);
});
t('plateau flagged after 3 flat sessions', () => {
  const r = P.suggest(ex, [log(60, [9, 8, 8]), log(60, [9, 8, 8]), log(60, [9, 8, 8])]);
  assert.strictEqual(r.plateau, true);
});
t('progress is not a plateau', () => {
  const r = P.suggest(ex, [log(60, [8, 8, 8]), log(60, [9, 8, 8]), log(60, [10, 9, 8])]);
  assert.strictEqual(r.plateau, false);
});
t('estimate1RM uses best set', () => {
  assert.strictEqual(P.estimate1RM(log(100, [5, 3])), 116.7);
});
t('rounding to increment', () => {
  assert.strictEqual(P.roundTo(61.3, 2.5), 62.5);
});
finish();
