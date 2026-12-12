import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore,
  query, runTransaction, setDoc, where, writeBatch, getDocsFromServer, updateDoc, deleteDoc, deleteField,
} from 'firebase/firestore';
import { createOnce, reconcileCourse } from '../src/context/retry-safe.js';
import { createPlanner } from '../src/context/planning.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
function client(t, uid) {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const app = initializeApp({ projectId: 'demo-study-manager' }, randomUUID());
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), uid ? { mockUserToken: { sub: uid } } : {});
  return db;
}
const denied = operation => assert.rejects(operation, error => error.code === 'permission-denied');

test('rapid and cross-client checkpoint changes preserve completion, timestamp and rollover', { skip: !host }, async t => {
  const uid = randomUUID();
  const a = client(t, uid), b = client(t, uid);
  const taskId = randomUUID(), courseId = randomUUID();
  const task = doc(a, 'tasks', taskId);
  const course = doc(a, 'courses', courseId);
  const week = '2026-12-07';
  await setDoc(course, { userId: uid, name: 'Math', latestTaskId: taskId });
  await setDoc(task, { userId: uid, courseId, weekStart: week, notes: 'keep', completed: false });
  const planners = [createPlanner(a, uid), createPlanner(b, uid)];
  for (const planner of planners) await planner.loadScreen('tasks', { week, today: week, pages: 0 });
  for (const second of planners) {
    await Promise.all([
      planners[0].setTaskProgress(taskId, 'topicStudied', true, '2026-12-14'),
      second.setTaskProgress(taskId, 'writtenToNotebook', true, '2026-12-14'),
    ]);
    const result = (await getDoc(task)).data();
    assert.deepEqual([result.topicStudied, result.writtenToNotebook, result.completed], [true, true, true]);
    assert.ok(result.completedAt);
    assert.equal(result.notes, 'keep');
    await second.setTaskProgress(taskId, 'writtenToNotebook', true, '2026-12-14');
    assert.equal((await getDoc(task)).data().completedAt, result.completedAt);
    await planners[0].setTaskProgress(taskId, 'completed', false, '2026-12-14');
    const reopened = (await getDoc(task)).data();
    assert.deepEqual([reopened.topicStudied, reopened.writtenToNotebook, reopened.completed, reopened.completedAt],
      [false, false, false, null]);
  }
  const rows = await getDocs(query(collection(a, 'tasks'), where('userId', '==', uid)));
  assert.equal(rows.size, 2);
  assert.equal((await getDoc(course)).data().latestTaskId, uid + ':' + courseId + ':2026-12-14');
  await updateDoc(task, { topicStudied: true, writtenToNotebook: true, completed: false });
  const fresh = createPlanner(b, uid);
  await fresh.loadScreen('tasks', {week, today: '2026-12-14', pages: 0});
  assert.equal((await getDoc(task)).data().completed, true);
});

test('production rules isolate document paths and preserve ownership on all four collections', { skip: !host }, async t => {
  const uid = randomUUID();
  const owner = client(t, uid);
  const otherId = uid + '-other';
  const other = client(t, otherId);
  const anonymous = client(t);
  for (const name of ['courses', 'timetable', 'tasks', 'study_sessions']) {
    const id = randomUUID();
    const own = doc(owner, name, id);
    const foreign = doc(other, name, id);
    await setDoc(own, { userId: uid });
    await updateDoc(own, { notes: 'edited' });
    await denied(updateDoc(own, { userId: otherId }));
    await denied(updateDoc(own, { userId: deleteField() }));
    await denied(getDoc(foreign));
    await denied(updateDoc(foreign, { notes: 'changed' }));
    await denied(deleteDoc(foreign));
    await denied(getDoc(doc(anonymous, name, id)));
    await denied(getDocs(collection(owner, name)));
    await denied(getDocs(query(collection(other, name), where('userId', '==', uid))));
    await deleteDoc(own);
  }
  for (const [name, id] of [['tasks', uid + ':course:2026-12-07'], ['study_sessions', uid + ':' + 'a'.repeat(32)]]) {
    const own = doc(owner, name, id);
    assert.equal((await getDoc(own)).exists(), false);
    const foreign = doc(other, name, id);
    await denied(getDoc(foreign));
    await denied(getDoc(doc(anonymous, name, id)));
    await denied(setDoc(foreign, { userId: otherId }));
    await denied(setDoc(foreign, { userId: uid }));
    await denied(getDoc(doc(owner, name, 'legacy-missing')));
    await setDoc(own, { userId: uid });
    await denied(getDoc(foreign));
    await denied(updateDoc(foreign, { notes: 'changed' }));
    await denied(getDoc(doc(anonymous, name, id)));
  }
  await denied(setDoc(doc(owner, 'unmanaged', uid), { userId: uid }));
});
test('two Firestore clients converge on one generated week and one saved session', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const uid = randomUUID();
  const clients = [client(t, uid), client(t, uid)];
  const courseId = 'math-' + uid;
  const course = db => doc(db, 'courses', courseId);
  const task = (db, id) => doc(db, 'tasks', id);
  await setDoc(course(clients[0]), { userId: uid, name: 'Math' });
  const generate = (db, today) => runTransaction(db, tx => reconcileCourse(tx, {
    uid, courseId, courseRef: course(db), taskRef: id => task(db, id), today, now: 42,
  }));
  const [a, b] = await Promise.all(clients.map(db => generate(db, '2026-12-07')));
  assert.equal(a.id, b.id);
  assert.equal((await getDocs(query(collection(clients[0], 'tasks'), where('userId', '==', uid)))).size, 1);
  assert.equal((await getDoc(course(clients[0]))).data().latestTaskId, a.id);

  await updateDoc(task(clients[0], a.id), {completed:true});
  const [next, replay] = await Promise.all(clients.map(db => generate(db, '2026-12-14')));
  assert.equal(next.id, replay.id);
  assert.equal(next.weekStart, '2026-12-14');
  assert.equal((await getDoc(course(clients[0]))).data().latestTaskId, next.id);
  const sessionId = uid + ':' + randomUUID().replaceAll('-', '');
  const save = (db, index) => runTransaction(db, tx => createOnce(tx, doc(db, 'study_sessions', sessionId),
    { userId: uid, durationSeconds: 120 + index }));
  const [first, second] = await Promise.all(clients.map(save));
  assert.deepEqual(second, first);
  assert.deepEqual(await save(clients[1], 3), first);
  assert.equal((await getDocs(query(collection(clients[0], 'study_sessions'), where('userId', '==', uid)))).size, 1);
});

test('screen reads stay bounded as history grows; backlog and cascades reach unloaded history', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const uid = randomUUID();
  const db = client(t, uid);
  const today = '2026-12-14';
  const options = { week: today, today, day: 'Monday', pages: 0 };
  const id = key => uid + '-' + key;
  const records = [];
  const seed = (name, key, data) => records.push([doc(db,name,id(key)), { userId: uid, ...data }]);
  async function flush() {
    while (records.length) {
      const batch = writeBatch(db);
      for (const [ref, data] of records.splice(0, 400)) batch.set(ref,data);
      await batch.commit();
    }
  }
  for (let i = 0; i < 8; i++) {
    seed('courses', 'c'+i, { name:'Course '+i, latestTaskId:id('t'+i) });
    seed('tasks', 't'+i, { courseId:id('c'+i), weekStart:i ? today : '2026-12-13T10:00:00Z', completed:false });
  }
  for (let i = 0; i < 20; i++) seed('timetable','slot'+i,{ courseId:id('c0'), day:i < 5 ? 'Monday' : 'Tuesday' });
  await flush();
  let reads = [];
  function planner() {
    return createPlanner(db,uid,async q => {
      const snap = await getDocsFromServer(q);
      reads.push(snap.size);
      return snap;
    });
  }
  for (const [route, expected] of [['timer',[8]], ['courses',[8]], ['timetable',[8,20]], ['dashboard',[5,8,8]]]) {
    reads = [];
    await planner().loadScreen(route, options);
    assert.deepEqual(reads.sort((a,b) => a-b), expected);
  }
  for (let i = 0; i < 1000; i++) {
    seed('tasks','old'+i,{ courseId:id('c0'), weekStart:'2025-12-08', completed:true });
    seed('study_sessions','s'+i,{ durationSeconds:60 });
  }
  for (let i = 0; i < 30; i++) seed('tasks','back'+i,{ courseId:id('c1'), weekStart:'2026-12-07', completed:false });
  await flush();
  reads = [];
  const data = planner();
  await data.loadScreen('dashboard', options);
  assert.deepEqual(reads.sort((a,b) => a-b), [5,8,8]);
  reads = [];
  await data.loadScreen('tasks', {...options, pages:1});
  await data.loadScreen('tasks', {...options, pages:2});
  assert.deepEqual(reads, [25,5]);
  const backlog = [0,1].flatMap(i => data.cache.get('tasks/'+today+'/'+i).rows);
  assert.equal(new Set(backlog.map(row => row.id)).size, 30);
  await data.loadScreen('tasks', {...options, week:'2025-12-08'});
  assert.equal(data.cache.get('tasks/2025-12-08').rows.length, 1000);

  const cold = planner();
  await cold.clearScoped('tasks',id('c0'));
  await cold.clearScoped('timetable',id('c0'));
  const owned = name => getDocs(query(collection(db,name), where('userId','==',uid)));
  assert.equal((await owned('tasks')).docs.some(d => d.id === id('old999')), false);
  assert.equal((await getDoc(doc(db,'tasks',id('back0')))).exists(), true);
  assert.equal((await getDoc(doc(db,'study_sessions',id('s999')))).exists(), true);
  assert.equal((await owned('timetable')).size, 0);
  const foreign = doc(client(t, uid+'-other'),'tasks',id('foreign'));
  await setDoc(foreign, {userId:uid+'-other', courseId:id('c1'), weekStart:today, completed:false});
  await cold.clearScoped('tasks');
  assert.equal((await owned('tasks')).size, 0);
  assert.equal((await getDoc(foreign)).exists(), true);
  assert.equal((await getDoc(doc(db,'study_sessions',id('s0')))).exists(), true);
});
