import test from 'node:test';
import assert from 'node:assert/strict';
import { studyWeek, legacyWeek, latestTasks, reconcileCourse, createOnce } from '../src/context/retry-safe.js';

test('study weeks turn over at Monday midnight in India regardless of device timezone', () => {
  assert.equal(studyWeek(new Date('2026-12-13T18:29:59Z')), '2026-12-07');
  assert.equal(studyWeek(new Date('2026-12-13T18:30:00Z')), '2026-12-14');
  for (const value of ['2026-12-13T10:00:00Z', '2026-12-14T12:00:00Z', '2026-12-14']) {
    assert.equal(legacyWeek(value), '2026-12-14');
  }
});

// Firestore re-runs a conflicted transaction against the winning commit.
// This adapter exercises the callback against both successive snapshots.
function fixture(records) {
  const writes = [];
  return {
    writes, records,
    async get(key) { return { exists: () => Object.hasOwn(records, key), data: () => records[key] }; },
    set(key, data) { writes.push(key); records[key] = data; },
    update(key, changes) { writes.push(key); Object.assign(records[key], changes); },
  };
}

const course = { id: 'math', userId: 'student', name: 'Math' };
const options = { courseRef: 'course', taskRef: id => id, uid: 'student', today: '2026-12-14', now: 123 };
test('backfills a legacy pointer, respects incomplete backlog, and advances just one week', async () => {
  const old = { id: 'old', userId: 'student', courseId: 'math', weekStart: '2026-11-29T18:30:00Z', notes: 'keep', completed: false };
  const tx = fixture({ course: { ...course }, old: { ...old } });
  const latest = latestTasks([old]).get('math');
  await reconcileCourse(tx, { ...options, courseId: course.id, latest });
  assert.equal(tx.records.course.latestTaskId, 'old');
  assert.deepEqual(tx.writes, ['course']);
  tx.records.old.completed = true;
  const next = await reconcileCourse(tx, { ...options, courseId: course.id, latest });
  assert.equal(next.weekStart, '2026-12-07');
  tx.records[next.id].notes = 'edited';
  const replay = await reconcileCourse(tx, { ...options, courseId: course.id, latest });
  assert.equal(replay.id, next.id);
  assert.equal(replay.notes, 'edited');
  assert.deepEqual(tx.writes, ['course', next.id, 'course']);
  assert.equal(tx.records.old.notes, 'keep');
});

test('disabled or deleted courses produce no tasks; concurrent first opens converge', async () => {
  const tx = fixture({course: {...course, generateTasks: false}});
  const args = { ...options, courseId: course.id };
  await reconcileCourse(tx, args);
  delete tx.records.course;
  await reconcileCourse(tx, args);
  assert.equal(tx.writes.length, 0);
  tx.records.course = {...course};
  const first = await reconcileCourse(tx, args);
  const second = await reconcileCourse(tx, args);
  assert.equal(second.id, first.id);
  assert.deepEqual(tx.writes, [first.id, 'course']);
});

test('replaying a session save retains the original duration and date', async () => {
  const tx = fixture({});
  await createOnce(tx, 'session', {durationSeconds: 120, date: 'first'});
  assert.deepEqual(await createOnce(tx, 'session', {durationSeconds: 200, date: 'second'}), {durationSeconds: 120, date: 'first'});
  assert.deepEqual(tx.writes, ['session']);
});

test('a failed transaction read leaves the session available to save on retry', async () => {
  const tx = fixture({});
  const read = tx.get;
  tx.get = async () => { throw new Error('offline'); };
  await assert.rejects(createOnce(tx, 'same-session', { durationSeconds: 75 }), /offline/);
  assert.deepEqual(tx.writes, []);
  tx.get = read;
  await createOnce(tx, 'same-session', { durationSeconds: 75 });
  assert.deepEqual(tx.writes, ['same-session']);
});
