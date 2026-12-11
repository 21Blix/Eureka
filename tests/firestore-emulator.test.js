import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore,
  query, runTransaction, setDoc, where,
} from 'firebase/firestore';
import { createOnce, reconcileCourse } from '../src/context/retry-safe.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
test('two Firestore clients converge on one generated week and one saved session', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const uid = randomUUID();
  const clients = [0, 1].map(index => {
    const app = initializeApp({ projectId: 'demo-study-manager' }, uid + index);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]));
    return db;
  });
  const courseId = 'math-' + uid;
  const course = db => doc(db, 'courses', courseId);
  const task = (db, id) => doc(db, 'tasks', id);
  await setDoc(course(clients[0]), { userId: uid, name: 'Math' });
  const generate = db => runTransaction(db, tx => reconcileCourse(tx, {
    uid, courseId, courseRef: course(db), taskRef: id => task(db, id), today: '2026-12-07', now: 42,
  }));
  const [a, b] = await Promise.all(clients.map(generate));
  assert.equal(a.id, b.id);
  assert.equal((await getDocs(query(collection(clients[0], 'tasks'), where('userId', '==', uid)))).size, 1);
  assert.equal((await getDoc(course(clients[0]))).data().latestTaskId, a.id);

  const save = (db, index) => runTransaction(db, tx => createOnce(tx, doc(db, 'study_sessions', uid),
    { userId: uid, durationSeconds: 120 + index }));
  const [first, second] = await Promise.all(clients.map(save));
  assert.deepEqual(second, first);
  assert.deepEqual(await save(clients[1], 3), first);
  assert.equal((await getDocs(query(collection(clients[0], 'study_sessions'), where('userId', '==', uid)))).size, 1);
});
