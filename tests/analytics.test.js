import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeSessions } from '../src/components/analytics-summary.js';

test('each week keeps exact seconds, ranked courses and chronological trend points', () => {
  const session = (date, courseName, durationSeconds) => ({ date, courseName, durationSeconds });
  const summary = summarizeSessions([
    session('2026-12-14T00:00:00', '__proto__', 73),
    session('2026-12-13T23:59:59', 'Math', 3600),
    session('2026-12-14T09:00:00', 'Physics', 75),
    session('2026-12-14T10:00:00', '__proto__', 3),
  ]);
  assert.equal(summary.totalSeconds, 3751);
  assert.deepEqual(summary.weeks.map(w => w.seconds), [3600, 151]);
  const latest = summary.byWeek.get(summary.weeks[1].iso);
  assert.deepEqual(latest.courses.map(c => [c.name,c.seconds]), [['__proto__',76],['Physics',75]]);
  assert.equal(latest.hours, 151 / 3600);
});

test('undated sessions contribute to all-time totals only, and unnamed courses stay visible', () => {
  const summary = summarizeSessions([
    { date: 'invalid', durationSeconds: 30 },
    { durationSeconds: 60 },
    { date: '2026-12-14', durationSeconds: 100 },
  ]);
  assert.equal(summary.totalSeconds, 190);
  assert.equal(summary.weeks.length, 1);
  assert.equal(summary.weeks[0].courses[0].name, 'Unknown');
  assert.deepEqual(summarizeSessions([]).weeks, []);
});
