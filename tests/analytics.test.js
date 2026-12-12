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

test('same-name courses and unassigned history stay separate while renames share one total', () => {
  const row = (date, courseId, semesterId, courseName, durationSeconds) =>
    ({ date, courseId, semesterId, courseName, durationSeconds });
  const summary = summarizeSessions([
    row('2026-12-15', 'a', 'winter', 'Mechanics', 200),
    row('2026-12-14', 'a', 'winter', 'Physics', 150),
    row('2026-12-14', 'b', 'spring', 'Physics', 250),
    row('2026-12-15', null, null, 'Physics', 360),
    row('2026-12-16', null, null, 'Chemistry', 90),
  ]);
  assert.equal(summary.totalSeconds, 1050);
  assert.deepEqual(summary.weeks[0].courses.map(c => [c.name, c.seconds]), [
    ['Unassigned history', 450], ['Mechanics', 350], ['Physics', 250],
  ]);
});

test('same-name course bars identify their semesters', () => {
  const row = (courseId, semesterName) => ({ date: '2026-12-14', courseName: 'Physics', durationSeconds: 60, courseId, semesterId: courseId, semesterName });
  const { courses } = summarizeSessions([row('a','Fall'), row('b','Spring')]).weeks[0];
  assert.deepEqual(courses.map(course => course.label), ['Physics · Fall', 'Physics · Spring']);
});
