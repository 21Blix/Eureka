import { format, parseISO, startOfWeek } from 'date-fns';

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
    const name = session.courseName || 'Unknown';
    bucket.seconds += seconds;
    bucket.courses.set(name, (bucket.courses.get(name) ?? 0) + seconds);
  }
  const weeks = Array.from(buckets, ([iso, bucket]) => ({
    iso,
    week: format(bucket.monday, 'MMM do'),
    label: format(bucket.monday, "'Week of' MMM do, yyyy"),
    seconds: bucket.seconds,
    hours: bucket.seconds / 3600,
    courses: Array.from(bucket.courses, ([name, seconds]) => ({ name, seconds, hours: seconds / 3600 }))
      .sort((a, b) => b.seconds - a.seconds),
  })).sort((a, b) => a.iso.localeCompare(b.iso));
  return { totalSeconds, weeks, byWeek: new Map(weeks.map(week => [week.iso, week])) };
}
