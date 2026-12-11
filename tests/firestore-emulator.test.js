import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore,
  query, runTransaction, setDoc, where, writeBatch, getDocsFromServer,
} from 'firebase/firestore';
import { createOnce, reconcileCourse } from '../src/context/retry-safe.js';
import { createPlanner } from '../src/context/planning.js';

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

test('screen reads stay bounded as history grows; backlog and cascades reach unloaded history', { skip: !host }, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const uid = randomUUID();
  const app = initializeApp({ projectId: 'demo-study-manager' }, uid);
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]));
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
  assert.equal((await getDoc(doc(db,'tasks',id('old999')))).exists(), false);
  assert.equal((await getDoc(doc(db,'tasks',id('back0')))).exists(), true);
  assert.equal((await getDoc(doc(db,'study_sessions',id('s999')))).exists(), true);
  assert.equal((await getDoc(doc(db,'timetable',id('slot19')))).exists(), false);
  const foreign = doc(db,'tasks',id('foreign'));
  await setDoc(foreign, {userId:uid+'-other', courseId:id('c1'), weekStart:today, completed:false});
  await cold.clearScoped('tasks');
  assert.equal((await getDoc(doc(db,'tasks',id('back0')))).exists(), false);
  assert.equal((await getDoc(foreign)).exists(), true);
  assert.equal((await getDoc(doc(db,'study_sessions',id('s0')))).exists(), true);
});
