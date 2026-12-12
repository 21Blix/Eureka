import { collection, count, doc, getDocFromServer, getAggregateFromServer, getCountFromServer, getDocsFromServer,
  limit, query, startAfter, sum, where } from 'firebase/firestore';
import { legacyWeek } from './retry-safe.js';

export function semesterViews(db, uid) {
  const owner = where('userId', '==', uid);
  const scoped = (kind, id, ...filters) => query(collection(db, kind), owner, where('semesterId', '==', id), ...filters);
  return {
    async loadPastSemesters() {
      const snap = await getDocsFromServer(query(collection(db, 'semesters'), owner, where('status', '==', 'archived')));
      return snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => a.name.localeCompare(b.name));
    },
    async loadSemesterPreview(id) {
      const [courses, tasks, timetable] = await Promise.all([
        scoped('courses', id), scoped('tasks', id, where('completed', '==', false)), scoped('timetable', id)
      ].map(async q => (await getCountFromServer(q)).data().count));
      return { courses, tasks, timetable };
    },
    async loadArchivePage(id, kind, cursor) {
      if (!['tasks', 'courses', 'timetable', 'study_sessions'].includes(kind)) throw Error('Unknown archive view.');
      const snap = await getDocsFromServer(scoped(kind, id, ...(cursor ? [startAfter(cursor)] : []), limit(26)));
      const docs = snap.docs.slice(0, 25);
      const rows = docs.map(d => ({ ...d.data(), id: d.id }));
      const names = new Map();
      if (kind === 'tasks' || kind === 'timetable') {
        const ids = [...new Set(rows.map(r => r.courseId).filter(Boolean))];
        await Promise.all(ids.map(async courseId => {
          try {
            const course = await getDocFromServer(doc(db, 'courses', courseId));
            if (course.data()?.semesterId === id) names.set(courseId, course.data().name);
          } catch (error) {
            // A deleted legacy course has no stored owner. Keep its historical label.
            if (error.code !== 'permission-denied') throw error;
          }
        }));
        for (const row of rows) {
          row.courseName = names.get(row.courseId) ?? row.courseName;
          if (row.weekStart) row.weekStart = legacyWeek(row.weekStart);
        }
      }
      return { rows, last: docs.at(-1), more: snap.size > 25 };
    },
    async loadArchiveStats(id) {
      return (await getAggregateFromServer(scoped('study_sessions', id), { seconds: sum('durationSeconds'), sessions: count() })).data();
    }
  };
}
