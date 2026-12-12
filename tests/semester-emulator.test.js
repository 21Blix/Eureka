import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore,
  query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { initializeSemester, switchSemester, carryCourse } from '../src/context/semesters.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
function client(t, uid) {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const app = initializeApp({ projectId: 'demo-study-manager' }, randomUUID());
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), { mockUserToken: { sub: uid } });
  return db;
}
const denied = request => assert.rejects(request, e => e.code === 'permission-denied');

test('migration resumes after a saved page, freezes legacy writes and reconciles all session time', { skip: !host }, async t => {
  const uid = randomUUID();
  const a = client(t, uid), b = client(t, uid);
  const term = doc(collection(a, 'semesters'));
  const pref = doc(a, 'semesterPrefs', uid);
  const owned = (kind, key) => doc(a, kind, uid + '-' + key);
  const seed = writeBatch(a);
  for (const [key, name] of [['a', 'Math'], ['b', 'Physics'], ['c', ' physics ']]) {
    seed.set(owned('courses', key), { userId: uid, name });
  }
  for (let i = 0; i < 16; i++) {
    seed.set(owned('study_sessions', String(i)), { userId: uid, courseName: i % 2 ? 'Math' : 'Physics', durationSeconds: 30 });
  }
  seed.set(owned('tasks', 'custom'), { userId: uid, isCustom: true, notes: 'keep' });
  seed.set(owned('timetable', 'slot'), { userId: uid, courseId: owned('courses', 'c').id });
  await seed.commit();
  // Mimic a closed tab immediately after its first migration page committed.
  const begin = writeBatch(a);
  begin.set(term, { userId: uid, name: 'First', status: 'active' });
  begin.set(pref, { activeSemesterId: term.id, status: 'migrating', migrationCollection: 0, migrationCursor: '' });
  await begin.commit();
  const checkpoint = writeBatch(a);
  checkpoint.update(owned('courses', 'a'), { semesterId: term.id });
  checkpoint.update(pref, { migrationCursor: owned('courses', 'a').id });
  await checkpoint.commit();
  await denied(updateDoc(owned('courses', 'a'), { name: 'stale' }));
  await denied(setDoc(owned('courses', 'late'), { userId: uid, name: 'late' }));
  await denied(deleteDoc(owned('tasks', 'custom')));
  assert.deepEqual(await Promise.all([a, b].map(db => initializeSemester(db, uid, 'ignored'))), [term.id, term.id]);
  assert.equal((await getDoc(term)).data().name, 'First');
  assert.equal((await getDoc(pref)).data().status, 'ready');
  const sessions = await getDocs(query(collection(a, 'study_sessions'), where('userId', '==', uid)));
  assert.equal(sessions.docs.reduce((sum, row) => sum + row.data().durationSeconds, 0), 480);
  for (const row of sessions.docs.map(d => d.data())) {
    assert.equal(row.semesterId, row.courseName === 'Math' ? term.id : null);
    assert.equal(row.courseId, row.courseName === 'Math' ? owned('courses', 'a').id : null);
  }
  assert.deepEqual((await getDoc(owned('tasks', 'custom'))).data(), { userId: uid, isCustom: true, notes: 'keep', completed: false, semesterId: term.id });
  assert.equal((await getDoc(owned('timetable', 'slot'))).data().semesterId, term.id);
});

test('concurrent switch and carry are retry-safe, archives reject edits, and restore retains checkpoints', { skip: !host }, async t => {
  const uid = randomUUID();
  const a = client(t, uid), b = client(t, uid), other = client(t, randomUUID());
  const old = await initializeSemester(a, uid, 'First');
  const course = doc(collection(a, 'courses'));
  const task = doc(collection(a, 'tasks'));
  await setDoc(course, { userId: uid, semesterId: old, name: 'Math', color: 'red', generateTasks: true, latestTaskId: task.id });
  await setDoc(task, { userId: uid, semesterId: old, courseId: course.id, notes: 'preserved' });
  const switchTo = { name: 'Second', resumeWeek: '2026-12-14' };
  const [next, replay] = await Promise.all([a, b].map(db => switchSemester(db, uid, old, switchTo)));
  assert.equal(next, replay);
  assert.equal((await getDoc(doc(a, 'semesters', old))).data().status, 'archived');
  await denied(updateDoc(doc(b, 'tasks', task.id), { notes: 'stale' }));
  await denied(deleteDoc(course));
  await denied(setDoc(doc(collection(a, 'study_sessions')), { userId: uid, semesterId: next, durationSeconds: 60 }));
  await denied(setDoc(doc(collection(a, 'tasks')), { userId: uid, semesterId: next, courseId: course.id }));
  await denied(setDoc(doc(collection(a, 'courses')), { userId: uid, name: 'legacy' }));
  await denied(getDoc(doc(other, 'semesters', old)));
  await denied(getDoc(doc(other, 'semesterPrefs', uid)));
  const [carried, retry] = await Promise.all([a, b].map(db => carryCourse(db, uid, course.id, next)));
  assert.equal(carried.id, retry.id);
  assert.notEqual(carried.id, course.id);
  assert.deepEqual([carried.name, carried.color, carried.generateTasks, carried.latestTaskId], ['Math', 'red', true, undefined]);
  await switchSemester(a, uid, next, { restoreId: old, resumeWeek: '2027-01-04' });
  assert.equal((await getDoc(doc(a, 'semesters', old))).data().resumeWeek, '2027-01-04');
  assert.equal((await getDoc(course)).data().latestTaskId, task.id);
  assert.equal((await getDoc(task)).data().notes, 'preserved');
  await updateDoc(task, { notes: 'resumed' });
  await denied(updateDoc(doc(a, 'courses', carried.id), { name: 'stale after restore' }));
});
