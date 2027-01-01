const assert = require('assert');
const Sessions = require('../src/routine-sessions.js');
const { createSuite } = require('../scripts/test-support');
const { test, finish } = createSuite();

test('completed timer records elapsed wall-clock time', () => {
  const sessions = [];
  const entry = Sessions.complete(sessions, {
    id: 'timer-1', routine: 'Legs',
    startedAt: '2026-12-31T10:00:00.000Z', endedAt: '2026-12-31T11:15:00.000Z'
  });
  assert.strictEqual(entry.elapsedSeconds, 4500);
  assert.strictEqual(sessions.length, 1);
});

test('snooze completion updates the original timer record', () => {
  const sessions = [];
  const first = Sessions.complete(sessions, {
    id: 'timer-1', routine: 'Legs',
    startedAt: '2026-12-31T10:00:00.000Z', endedAt: '2026-12-31T11:00:00.000Z'
  });
  const updated = Sessions.complete(sessions, {
    id: 'timer-1', routine: 'Legs',
    startedAt: '2026-12-31T10:00:00.000Z', endedAt: '2026-12-31T11:05:00.000Z'
  });
  assert.strictEqual(sessions.length, 1);
  assert.strictEqual(updated.id, first.id);
  assert.strictEqual(updated.elapsedSeconds, 3900);
});

test('sanitize recalculates duration and drops invalid or duplicate records', () => {
  const records = Sessions.sanitize([
    { id: 'timer-1', routine: 'Legs', startedAt: '2026-12-31T10:00:00Z', endedAt: '2026-12-31T10:30:00Z', elapsedSeconds: 1 },
    { id: 'timer-1', routine: 'Push', startedAt: '2026-12-31T10:00:00Z', endedAt: '2026-12-31T10:30:00Z' },
    { id: 'bad', routine: 'Legs', startedAt: 'invalid', endedAt: '2026-12-31T10:30:00Z' },
    { id: 'negative', routine: 'Legs', startedAt: '2026-12-31T11:00:00Z', endedAt: '2026-12-31T10:30:00Z' }
  ]);
  assert.strictEqual(records.length, 1);
  assert.strictEqual(records[0].elapsedSeconds, 1800);
});

finish();
