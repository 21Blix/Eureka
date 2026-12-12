import { format, parseISO, startOfWeek } from 'date-fns';

function rankedCourses(courses) {
  const labels = new Set();
  const duplicates = new Set();
  const rows = Array.from(courses.values(), ({ key, name, seconds, semesterId, semesterName, unassigned }) => {
    const label = semesterName ? name + ' · ' + semesterName : name;
    if (labels.has(label)) duplicates.add(label);
    labels.add(label);
    return { key, name, label, seconds, semesterId, unassigned, hours: seconds / 3600 };
  });
  for (const row of rows) {
    if (duplicates.has(row.label) && row.key.startsWith('course/')) row.label += ' · ' + row.key.slice(7);
  }
  return rows.sort((a, b) => b.seconds - a.seconds);
}

export function summarizeSessions(sessions) {
  let totalSeconds = 0;
  const buckets = new Map();
  for (const session of sessions) {
    const seconds = Number.isFinite(session.durationSeconds) ? session.durationSeconds : 0;
    totalSeconds += seconds;
    if (typeof session.date !== 'string') continue;
    const date = parseISO(session.date);
    if (Number.isNaN(date.getTime())) continue;
    const monday = startOfWeek(date, { weekStartsOn: 1 });
    const iso = monday.toISOString();
    if (!buckets.has(iso)) buckets.set(iso, { monday, seconds: 0, courses: new Map() });
    const bucket = buckets.get(iso);
    const unassigned = session.semesterId === null && !session.courseId;
    const name = unassigned ? 'Unassigned history' : session.courseName || 'Unknown';
    const key = unassigned ? 'unassigned' : session.courseId ? 'course/' + session.courseId : 'name/' + name;
    let course = bucket.courses.get(key);
    if (!course) {
      course = { key, name, semesterId: session.semesterId, semesterName: session.semesterName, unassigned, seconds: 0, lastDate: date };
      bucket.courses.set(key, course);
    } else if (date >= course.lastDate) {
      course.name = name;
      course.semesterName = session.semesterName ?? course.semesterName;
      course.lastDate = date;
    }
    course.seconds += seconds;
    bucket.seconds += seconds;
  }
  const weeks = Array.from(buckets, ([iso, bucket]) => ({
    iso,
    week: format(bucket.monday, 'MMM do'),
    label: format(bucket.monday, "'Week of' MMM do, yyyy"),
    seconds: bucket.seconds,
    hours: bucket.seconds / 3600,
    courses: rankedCourses(bucket.courses),
  })).sort((a, b) => a.iso.localeCompare(b.iso));
  return { totalSeconds, weeks, byWeek: new Map(weeks.map(week => [week.iso, week])) };
}
