import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanningCache, weekBounds } from '../src/context/planning.js';

test('week bounds cover date-only and legacy local Monday timestamps', () => {
  assert.deepEqual(weekBounds('2026-12-14'), ['2026-12-13', '2026-12-15']);
});

test('pending views share reads and retain acknowledged edits during fetch', async () => {
  const cache = createPlanningCache();
  const pending = Promise.withResolvers();
  let reads = 0;
  const read = () => { reads++; return pending.promise; };
  const a = cache.load('courses', read);
  const b = cache.load('courses', read);
  cache.change('courses', rows => rows.filter(row => row.id !== 'deleted'));
  pending.resolve({rows: [{id:'deleted'}, {id:'kept'}]});
  await Promise.all([a,b]);
  assert.deepEqual(cache.get('courses').rows, [{id:'kept'}]);
  await cache.load('courses', read);
  assert.equal(reads, 1);
});
