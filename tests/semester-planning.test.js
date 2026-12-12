import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, doc, getDoc, getDocsFromServer, getFirestore,
  query, setDoc, where, writeBatch } from 'firebase/firestore';
import { createPlanner } from '../src/context/planning.js';
import { initializeSemester, switchSemester } from '../src/context/semesters.js';
import { semesterViews } from '../src/context/semester-views.js';

const host = process.env.FIRESTORE_EMULATOR_HOST;
test('dashboard query cost stays constant across 2,000 archived records and restore resumes at the chosen week', {skip: !host}, async t => {
  assert.match(host, /^127\.0\.0\.1:\d+$/);
  const uid = randomUUID();
  const app = initializeApp({projectId:'demo-study-manager'}, uid);
  t.after(() => deleteApp(app));
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), { mockUserToken: {sub:uid} });
  const first = await initializeSemester(db, uid, 'Spring');
  const course = doc(collection(db, 'courses'));
  const week = '2026-12-07';
  await setDoc(course, { userId:uid, semesterId:first, name:'Physics' });
  async function dashboard(id, today, resumeWeek) {
    const reads = [];
    const planner = createPlanner(db, uid, async q => {
      const snap = await getDocsFromServer(q);
      reads.push(snap.size);
      return snap;
    }, { id, resumeWeek });
    await planner.loadScreen('dashboard', {today, week:today, day:'Monday', pages:0});
    return reads.sort((a,b) => a-b);
  }
  await dashboard(first, week);
  const before = await dashboard(first, week);
  const second = await switchSemester(db, uid, first, { name:'Autumn', resumeWeek:week });
  const scope = { userId:uid, semesterId:second };
  const pastCourse = doc(collection(db, 'courses'));
  await setDoc(pastCourse, { ...scope, name:'History', generateTasks:false });
  for (let offset = 0; offset < 1000; offset += 100) {
    const batch = writeBatch(db);
    for (let i = 0; i < 100; i++) {
      batch.set(doc(collection(db,'tasks')), { ...scope, isCustom:true, weekStart:week, completed:false });
      batch.set(doc(collection(db,'study_sessions')), { ...scope, courseId:pastCourse.id, durationSeconds:60 });
    }
    await batch.commit();
  }
  await switchSemester(db, uid, second, {restoreId:first,resumeWeek:week});
  const after = await dashboard(first,week,week);
  assert.deepEqual(after,before);
  assert.deepEqual(after,[0,1,1]);
  t.diagnostic('Cold Dashboard returned 2 documents across 3 list queries before and after archiving 1,000 tasks and 1,000 sessions.');
  const views = semesterViews(db,uid);
  assert.deepEqual(await views.loadArchiveStats(second), {seconds:60000,sessions:1000});
  const {rows,last,more} = await views.loadArchivePage(second,'tasks');
  assert.equal(rows.length,25);
  assert.equal(more,true);
  const next = await views.loadArchivePage(second,'tasks',last);
  assert.equal(next.rows.some(row=>rows.some(firstRow=>firstRow.id===row.id)),false);
  await switchSemester(db,uid,first,{restoreId:second,resumeWeek:week});
  const restart = '2027-01-18';
  await switchSemester(db,uid,second,{restoreId:first,resumeWeek:restart});
  await dashboard(first,'2027-01-11',restart);
  assert.match((await getDoc(course)).data().latestTaskId,/2026-12-07$/);
  await dashboard(first,restart,restart);
  const tasks = await getDocsFromServer(query(collection(db,'tasks'),where('userId','==',uid),where('semesterId','==',first)));
  assert.deepEqual(tasks.docs.map(row=>row.data().weekStart).sort(),[week,restart]);
});
