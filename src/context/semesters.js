import {
  collection, doc, documentId, getDocFromServer, getDocsFromServer, limit, orderBy,
  query, runTransaction, startAfter, Timestamp, where,
} from 'firebase/firestore';
import { studyWeek } from './retry-safe.js';

const collections = ['courses', 'tasks', 'timetable', 'study_sessions'];
// Each linked record may require a separate course read in Security Rules.
const pageSize = 12;

function semesterName(value) {
  const name = value?.trim();
  if (!name || name.length > 120) throw new Error('Use a semester name between 1 and 120 characters.');
  return name;
}

function page(db, uid, kind, cursor, size) {
  return getDocsFromServer(query(collection(db, kind), where('userId', '==', uid),
    orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(size)));
}

function normalizedName(name) {
  return typeof name === 'string' ? name.trim().toLowerCase() : '';
}

// Legacy data is frozen during setup, so this lookup remains valid across pages.
async function courseLookup(db, uid) {
  const ids = new Set();
  const names = new Map();
  let cursor;
  while (true) {
    const rows = await page(db, uid, 'courses', cursor, 128);
    for (const course of rows.docs) {
      ids.add(course.id);
      const key = normalizedName(course.data().name);
      if (key) names.set(key, names.has(key) ? null : course.id);
    }
    if (rows.size < 128) return { ids, names };
    cursor = rows.docs.at(-1).id;
  }
}

function attribution(kind, row, lookup, semesterId) {
  if (kind === 'tasks') {
    const completed = row.completed === true || (row.topicStudied === true && row.writtenToNotebook === true);
    return { semesterId, ...(completed !== row.completed && { completed }) };
  }
  if (kind === 'courses') return { semesterId };
  if (kind === 'study_sessions') {
    const courseId = row.courseId
      ? (lookup.ids.has(row.courseId) ? row.courseId : null)
      : lookup.names.get(normalizedName(row.courseName)) ?? null;
    return { semesterId: courseId ? semesterId : null, courseId };
  }
  // Keep orphaned legacy references for historical display and diagnosis.
  return { semesterId };
}

export async function initializeSemester(db, uid, name) {
  const pref = doc(db, 'semesterPrefs', uid);
  const term = doc(collection(db, 'semesters'));
  await runTransaction(db, async tx => {
    if ((await tx.get(pref)).exists()) return;
    tx.set(term, { userId: uid, name: semesterName(name), status: 'active', createdAt: Timestamp.now() });
    tx.set(pref, { activeSemesterId: term.id, status: 'migrating', migrationCollection: 0, migrationCursor: '' });
  }).catch(async error => {
    if (error.code !== 'permission-denied' || !(await getDocFromServer(pref)).exists()) throw error;
  });

  let lookup;
  while (true) {
    const state = (await getDocFromServer(pref)).data();
    if (state.status === 'ready') return state.activeSemesterId;
    const kind = collections[state.migrationCollection];
    if (!kind) throw new Error('Unknown semester migration state.');
    if (kind === 'study_sessions' && !lookup) lookup = await courseLookup(db, uid);
    const rows = await page(db, uid, kind, state.migrationCursor, pageSize);
    const finished = rows.size < pageSize;
    await runTransaction(db, async tx => {
      const current = (await tx.get(pref)).data();
      if (current.status !== 'migrating' || current.migrationCollection !== state.migrationCollection ||
          current.migrationCursor !== state.migrationCursor) return;
      for (const row of rows.docs) {
        tx.update(row.ref, attribution(kind, row.data(), lookup, current.activeSemesterId));
      }
      if (finished && kind === 'study_sessions') {
        tx.set(pref, { activeSemesterId: current.activeSemesterId, status: 'ready' });
      } else {
        tx.update(pref, {
          migrationCollection: state.migrationCollection + Number(finished),
          migrationCursor: finished ? '' : rows.docs.at(-1).id,
        });
      }
    }).catch(async error => {
      if (error.code !== 'permission-denied') throw error;
      const latest = (await getDocFromServer(pref)).data();
      if (latest.status === state.status && latest.migrationCollection === state.migrationCollection &&
          latest.migrationCursor === state.migrationCursor) throw error;
    });
  }
}

export async function switchSemester(db, uid, expectedActiveId, { name, restoreId, resumeWeek }) {
  if (!expectedActiveId || (!!name === !!restoreId) || restoreId === expectedActiveId) {
    throw new Error('Choose another semester or enter a new semester name.');
  }
  const label = restoreId ? null : semesterName(name);
  const restart = resumeWeek ?? studyWeek();
  const date = new Date(restart + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || studyWeek(date) !== restart) throw new Error('Choose a Monday to resume from.');
  const pref = doc(db, 'semesterPrefs', uid);
  const next = restoreId ? doc(db, 'semesters', restoreId) : doc(collection(db, 'semesters'));
  function alreadySwitched(current) {
    const last = current?.lastSwitch;
    return current?.status === 'ready' && current.activeSemesterId !== expectedActiveId &&
      last?.from === expectedActiveId && last.restoreId === (restoreId ?? null) &&
      last.name === label && last.resumeWeek === restart;
  }
  return runTransaction(db, async tx => {
    const current = (await tx.get(pref)).data();
    if (current?.status !== 'ready') throw new Error('Finish semester setup first.');
    if (current.activeSemesterId !== expectedActiveId) {
      if (alreadySwitched(current)) return current.activeSemesterId;
      throw new Error('The active semester changed. Reopen the semester selector.');
    }
    if (restoreId) {
      const target = (await tx.get(next)).data();
      if (target?.userId !== uid || target.status !== 'archived') throw new Error('Choose an archived semester.');
      tx.update(next, { status: 'active', resumeWeek: restart });
    } else {
      tx.set(next, { userId: uid, name: label, status: 'active', createdAt: Timestamp.now(), resumeWeek: restart });
    }
    tx.update(doc(db, 'semesters', expectedActiveId), { status: 'archived' });
    tx.set(pref, { status: 'ready', activeSemesterId: next.id,
      lastSwitch: { from: expectedActiveId, name: label, restoreId: restoreId ?? null, resumeWeek: restart } });
    return next.id;
  }).catch(async error => {
    // Rules can reject a stale transaction before the SDK sees a retryable conflict.
    if (error.code === 'permission-denied') {
      const current = (await getDocFromServer(pref)).data();
      if (alreadySwitched(current)) return current.activeSemesterId;
    }
    throw error;
  });
}

export async function carryCourse(db, uid, sourceCourseId, activeId) {
  const bytes = new TextEncoder().encode(JSON.stringify([activeId, sourceCourseId]));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    n => n.toString(16).padStart(2, '0')).join('');
  const target = doc(db, 'courses', uid + ':carry:' + hash);
  return runTransaction(db, async tx => {
    const state = (await tx.get(doc(db, 'semesterPrefs', uid))).data();
    if (state?.status !== 'ready' || state.activeSemesterId !== activeId) throw new Error('The active semester changed.');
    const source = (await tx.get(doc(db, 'courses', sourceCourseId))).data();
    if (source?.userId !== uid || !source.semesterId || source.semesterId === activeId || source.deleting) {
      throw new Error('Choose a course from a past semester.');
    }
    const existing = await tx.get(target);
    if (existing.exists()) return { ...existing.data(), id: target.id };
    const course = { userId: uid, semesterId: activeId, name: source.name, generateTasks: source.generateTasks !== false,
      carriedFromCourseId: sourceCourseId, createdAt: Timestamp.now() };
    if (source.color != null) course.color = source.color;
    tx.set(target, course);
    return { ...course, id: target.id };
  });
}
