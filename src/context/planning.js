import { collection, doc, getDocsFromServer, limit, orderBy, query, runTransaction,
  startAfter, Timestamp, where, writeBatch } from 'firebase/firestore';
import { legacyWeek, latestTasks, needsCompletionRepair, reconcileCourse, studyWeek } from './retry-safe.js';

const DAY = 86_400_000;
const PAGE = 25;
export function weekBounds(week) {
  const monday = Date.parse(week);
  return [-DAY, DAY].map(offset => new Date(monday + offset).toISOString().slice(0, 10));
}

export function createPlanningCache() {
  const entries = new Map();
  const listeners = new Set();
  let version = 0;
  function notify() { version++; listeners.forEach(fn => fn()); }
  function load(key, read) {
    if (entries.has(key)) return entries.get(key).request;
    const entry = { changes: [] };
    entries.set(key, entry);
    entry.request = Promise.resolve().then(read).then(page => {
      for (const change of entry.changes) page = { ...page, rows: change(page.rows) };
      entry.changes = [];
      entry.page = page;
      notify();
      return page;
    }).catch(error => {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    });
    return entry.request;
  }
  function change(key, edit) {
    const entry = entries.get(key);
    if (!entry) return;
    if (entry.page) {
      entry.page = { ...entry.page, rows: edit(entry.page.rows) };
      entry.request = Promise.resolve(entry.page);
    } else entry.changes.push(edit);
    notify();
  }
  return {
    load, change, get: key => entries.get(key)?.page, has: key => entries.has(key), keys: () => entries.keys(),
    version: () => version, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

export function createPlanner(db, uid, read = getDocsFromServer, semester = null) {
  const cache = createPlanningCache();
  const pendingProgress = new Map();
  function scoped(name, ...filters) {
    return query(collection(db, name), where('userId', '==', uid), ...(semester ? [where('semesterId', '==', semester.id)] : []), ...filters);
  }
  async function fetchPage(name, ...filters) {
    const snap = await read(scoped(name, ...filters));
    const rows = await Promise.all(snap.docs.map(async d => {
      const data = d.data();
      if (name === 'tasks' && needsCompletionRepair(data)) {
        const repaired = await commitProgress(d.ref);
        return repaired?.task;
      }
      if (name === 'tasks') data.weekStart = legacyWeek(data.weekStart);
      return { ...data, id: d.id };
    }));
    return { rows: rows.filter(Boolean), last: snap.docs.at(-1) };
  }

  async function commitProgress(ref, field, checked) {
    return runTransaction(db, async tx => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) {
        if (!field) return null;
        throw new Error('Task no longer exists.');
      }
      const stored = snapshot.data();
      const task = { ...stored, id: ref.id, weekStart: legacyWeek(stored.weekStart) };
      if (!field && !needsCompletionRepair(stored)) return { task };
      const changes = {};
      for (const checkpoint of ['topicStudied', 'writtenToNotebook']) {
        if ((field === checkpoint || field === 'completed') && stored[checkpoint] !== checked) {
          changes[checkpoint] = checked;
        }
      }
      const updated = { ...task, ...changes };
      const completed = updated.topicStudied === true && updated.writtenToNotebook === true;
      if (stored.completed !== completed) {
        changes.completed = completed;
        changes.completedAt = completed ? new Date().toISOString() : null;
      }
      if (Object.keys(changes).length) tx.update(ref, changes);
      return { task: { ...task, ...changes }, becameComplete: completed && !stored.completed };
    });
  }

  async function setTaskProgress(taskId, field, checked, today = studyWeek()) {
    // Apply local acknowledgements in click order. Firestore resolves contention across clients.
    const prior = pendingProgress.get(taskId) ?? Promise.resolve();
    const operation = prior.catch(() => {}).then(async () => {
      const { task, becameComplete } = await commitProgress(doc(db, 'tasks', taskId), field, checked);
      const current = find('tasks', taskId);
      writeLocal('tasks', { ...task, notes: current?.notes ?? task.notes });
      const course = find('courses', task.courseId);
      if (becameComplete && !task.isCustom && course && (!course.latestTaskId || course.latestTaskId === taskId)) {
        await generate(course, today, [task]);
      }
    });
    pendingProgress.set(taskId, operation);
    try { await operation; }
    finally { if (pendingProgress.get(taskId) === operation) pendingProgress.delete(taskId); }
  }
  function weekFilters(week) {
    const [start, end] = weekBounds(week);
    return [where('weekStart', '>=', start), where('weekStart', '<', end)];
  }
  function writeLocal(name, row, remove = false, insertInBacklog = true) {
    for (const key of cache.keys()) {
      const [type, scope, page] = key.split('/');
      if (type !== name) continue;
      cache.change(key, rows => {
        const existing = rows.some(r => r.id === row.id);
        let include = !remove;
        if (name === 'timetable' && scope) include &&= scope === row.day;
        if (name === 'tasks' && page === undefined) include &&= scope === row.weekStart;
        if (name === 'tasks' && page !== undefined) {
          include &&= !row.completed && row.weekStart < scope && (existing || (insertInBacklog && page === '0'));
        }
        if (!include) return existing ? rows.filter(r => r.id !== row.id) : rows;
        const next = existing ? rows.map(r => r.id === row.id ? row : r) : [...rows, row];
        return name === 'courses' ? next.sort((a,b) => a.name.localeCompare(b.name)) : next;
      });
    }
  }
  function find(name, id) {
    for (const key of cache.keys()) {
      if (key.split('/')[0] !== name) continue;
      const row = cache.get(key)?.rows.find(r => r.id === id);
      if (row) return row;
    }
  }
  async function latestForCourse(courseId, exclude) {
    const filter = where('courseId', '==', courseId);
    const newest = await fetchPage('tasks', filter, orderBy('weekStart','desc'), limit(exclude ? 2 : 1));
    const candidate = newest.rows.find(r => r.id !== exclude);
    if (!candidate) return null;
    const peers = await fetchPage('tasks', filter, ...weekFilters(candidate.weekStart));
    return latestTasks(peers.rows.filter(r => r.id !== exclude)).get(courseId);
  }
  async function generate(course, today, visible = [], newCourse = false) {
    if ((course.semesterId ?? null) !== (semester?.id ?? null) || course.deleting || course.generateTasks === false) return;
    let latest = visible.find(t => t.id === course.latestTaskId);
    if (latest && !(semester?.resumeWeek > latest.weekStart) && (!latest.completed || latest.weekStart >= today)) return;
    if (!course.latestTaskId && !newCourse) latest = await latestForCourse(course.id);
    const task = await runTransaction(db, tx => reconcileCourse(tx, {
      courseRef: doc(db, 'courses', course.id), courseId: course.id,
      semesterRef: semester && doc(db, 'semesters', semester.id), taskRef: id => doc(db, 'tasks', id), uid, today, now: Timestamp.now(), latest,
    }));
    if (task) {
      const generated = task.id !== course.latestTaskId && task.id !== latest?.id;
      writeLocal('tasks', task, false, generated);
      const current = find('courses', course.id);
      if (current && current.latestTaskId !== task.id) writeLocal('courses', { ...current, latestTaskId: task.id });
    }
  }
  async function loadScreen(screen, { week, today, day, pages }) {
    const courses = cache.load('courses', async () => {
      const page = await fetchPage('courses');
      page.rows.sort((a,b) => a.name.localeCompare(b.name));
      return page;
    });
    const jobs = [courses];
    if (screen === 'timetable' || screen === 'presets' || (screen === 'dashboard' && cache.has('timetable'))) {
      jobs.push(cache.load('timetable', () => fetchPage('timetable')));
    } else if (screen === 'dashboard') {
      jobs.push(cache.load('timetable/' + day, () => fetchPage('timetable', where('day','==', day))));
    }
    if (screen === 'dashboard' || screen === 'tasks') {
      const weekly = cache.load('tasks/' + week, () => fetchPage('tasks', ...weekFilters(week)));
      jobs.push(weekly);
      if (week === today) jobs.push(cache.load('generation/' + today, async () => {
        const [list, tasks] = await Promise.all([courses, weekly]);
        await Promise.all(list.rows.map(c => generate(c, today, tasks.rows)));
        return { rows: [] };
      }));
      if (screen === 'tasks' && week === today && pages) jobs.push((async () => {
        let cursor;
        for (let i = 0; i < pages; i++) {
          const after = cursor;
          const page = await cache.load('tasks/' + week + '/' + i, async () => {
            const result = await fetchPage('tasks', where('completed','==',false),
              where('weekStart','<',weekBounds(week)[0]), orderBy('weekStart','desc'),
              ...(after ? [startAfter(after)] : []), limit(PAGE));
            return { ...result, more: result.rows.length === PAGE };
          });
          cursor = page.last;
          if (!page.more) break;
        }
      })());
    }
    await Promise.all(jobs);
  }
  async function clearScoped(name, courseId) {
    const filters = courseId ? [where('courseId','==',courseId)] : [];
    for (;;) {
      const snap = await getDocsFromServer(scoped(name, ...filters, limit(400)));
      if (snap.empty) return;
      const batch = writeBatch(db);
      for (const row of snap.docs) batch.delete(row.ref);
      await batch.commit();
      const ids = new Set(snap.docs.map(row => row.id));
      for (const key of cache.keys()) {
        if (key.split('/')[0] === name) cache.change(key, rows => rows.filter(row => !ids.has(row.id)));
      }
      if (snap.size < 400) return;
    }
  }
  return { cache, loadScreen, writeLocal, find, generate, setTaskProgress, latestForCourse, clearScoped };
}
