const DAY = 86_400_000;
const WEEK = 7 * DAY;
const MONDAY = Date.UTC(1970, 0, 5);
const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

function dateKey(time) {
  return new Date(time).toISOString().slice(0, 10);
}

export function studyWeek(date = new Date()) {
  const parts = Object.fromEntries(indiaDate.formatToParts(date).map(p => [p.type, p.value]));
  const day = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  return dateKey(MONDAY + Math.floor((day - MONDAY) / WEEK) * WEEK);
}

// Legacy values are local Monday midnight stored as UTC, anywhere from UTC−12 to UTC+14.
export function legacyWeek(value) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return '';
  return dateKey(MONDAY + Math.round((time - MONDAY) / WEEK) * WEEK);
}

export function latestTasks(tasks) {
  const latest = new Map();
  for (const task of tasks) {
    if (task.isCustom || !task.courseId) continue;
    const week = legacyWeek(task.weekStart);
    if (!week) continue;
    const previous = latest.get(task.courseId);
    // Retain unfinished work if an older client generated duplicates for one week.
    if (!previous || week > previous.weekStart ||
        (week === previous.weekStart && previous.completed && !task.completed)) {
      latest.set(task.courseId, { ...task, weekStart: week });
    }
  }
  return latest;
}

export async function createOnce(transaction, ref, fields) {
  const existing = await transaction.get(ref);
  if (existing.exists()) return existing.data();
  transaction.set(ref, fields);
  return fields;
}

export function needsCompletionRepair(task) {
  return task?.topicStudied === true && task.writtenToNotebook === true && !task.completed;
}

export async function reconcileCourse(tx, { courseRef, courseId, taskRef, uid, today, now, latest, semesterRef }) {
  const snapshot = await tx.get(courseRef);
  if (!snapshot.exists()) return null;
  const course = snapshot.data();
  if (course.userId !== uid || course.deleting || course.generateTasks === false) return null;

  if ((course.semesterId ?? null) !== (semesterRef?.id ?? null)) return null;
  const term = semesterRef && (await tx.get(semesterRef)).data();
  if (semesterRef && (term?.status !== 'active' || term.userId !== uid)) return null;
  if (term?.resumeWeek > today) return null;
  let previous;
  const ids = new Set([course.latestTaskId, latest?.id].filter(Boolean));
  for (const id of ids) {
    const record = await tx.get(taskRef(id));
    if (!record.exists()) continue;
    const task = record.data();
    if (task.semesterId !== course.semesterId || task.courseId !== courseId || task.userId !== uid || task.isCustom) continue;
    previous = latestTasks([...(previous ? [previous] : []), { ...task, id }]).get(courseId);
  }

  const repair = needsCompletionRepair(previous);
  if (repair) previous = { ...previous, completed: true, completedAt: new Date().toISOString() };
  let result = previous;
  const restarting = previous && term?.resumeWeek > previous.weekStart;
  const week = restarting ? term.resumeWeek : previous ? dateKey(Date.parse(previous.weekStart) + WEEK) : today;
  if ((!previous || previous.completed || restarting) && week <= today) {
    const id = [uid, courseId, week].map(encodeURIComponent).join(':');
    const fields = await createOnce(tx, taskRef(id), {
      ...(semesterRef && { semesterId: semesterRef.id }), userId: uid, courseId, courseName: course.name, weekStart: week,
      completed: false, topicStudied: false, writtenToNotebook: false, notes: '', createdAt: now,
    });
    result = { ...fields, id };
  }
  if (repair) tx.update(taskRef(previous.id), { completed: true, completedAt: previous.completedAt });
  if (result && result.id !== course.latestTaskId) tx.update(courseRef, { latestTaskId: result.id });
  return result;
}
