import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionHistory, changedFields } from '../src/context/data-cache.js';

test('history is lazy and concurrent or repeated visits share the read', async () => {
  const pending = Promise.withResolvers();
  let reads = 0;
  let sessions;
  const history = createSessionHistory(() => { reads++; return pending.promise; }, rows => { sessions = rows; });
  history.add({ id: 'previous-save' });
  assert.equal(reads, 0);
  const first = history.load();
  const second = history.load();
  history.add({ id: 'during-read' });
  pending.resolve([{ id: 'old' }, { id: 'previous-save' }]);
  await Promise.all([first, second]);
  await history.load();
  history.add({ id: 'later' });
  assert.equal(reads, 1);
  assert.deepEqual(sessions.map(row => row.id).sort(), ['during-read', 'later', 'old', 'previous-save']);
});

test('a failed read can retry and a successful empty read stays cached', async () => {
  let reads = 0;
  const history = createSessionHistory(async () => {
    if (++reads === 1) throw new Error('offline');
    return [];
  }, () => {});
  await assert.rejects(history.load(), /offline/);
  await history.load();
  await history.load();
  assert.equal(reads, 2);
});

test('edits keep only changed fields and omit absent legacy values', () => {
  assert.deepEqual(changedFields({ name: 'Math' }, { name: 'Math', generateTasks: undefined }), {});
  assert.deepEqual(changedFields({ name: 'Math', generateTasks: true }, { name: 'Math', generateTasks: false }), { generateTasks: false });
});
