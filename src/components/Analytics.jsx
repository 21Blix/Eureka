import React, { useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../context/DataContext';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Cell, CartesianGrid,
} from 'recharts';
import { summarizeSessions } from './analytics-summary';
import { TrendingUp, Clock, BookOpen, Timer } from 'lucide-react';
import PageHeader from './PageHeader';
import StateCard from './StateCard';

const FALLBACK_COLORS = ['#EF0107', '#2563EB', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899'];

function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  if (safe === 0) return '0m';
  if (safe < 60) return '<1m';
  const totalMins = Math.round(safe / 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function truncateLabel(text, max = 20) {
  if (!text || text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}

function ChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const point = payload[0].payload;
    const seconds = Number.isFinite(point?.seconds) ? point.seconds : (payload[0].value || 0) * 3600;
    return (
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--bg-tertiary)',
        borderRadius: 10,
        padding: '0.6rem 0.9rem',
        fontSize: '0.84rem',
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
      }}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '0.2rem', fontWeight: 500 }}>
          {point?.label || label}
        </p>
        <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          {formatDuration(seconds)}
        </p>
      </div>
    );
  }
  return null;
}

export default function Analytics() {
  const { studySessions, loadStudySessions, planner } = useData();
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const loading = status !== 'ready';

  useSyncExternalStore(planner.cache.subscribe, planner.cache.version);
  const cachedCourses = planner.cache.get('courses')?.rows;

  useEffect(() => {
    let active = true;
    loadStudySessions().then(
      () => { if (active) setStatus('ready'); },
      () => { if (active) setStatus('error'); },
    );
    // Warm course colors if not yet cached (non-blocking)
    if (!planner.cache.get('courses')) {
      planner.loadScreen('courses', {}).catch(() => {});
    }
    return () => { active = false; };
  }, [loadStudySessions, planner, attempt]);

  const courseColors = useMemo(() => {
    const byId = new Map();
    const byName = new Map();
    for (const c of cachedCourses ?? []) {
      if (c.color) {
        byId.set(c.id, c.color);
        byName.set(c.name, c.color);
      }
    }
    return { byId, byName };
  }, [cachedCourses]);

  const [chosenWeek, setChosenWeek] = useState('');
  const summary = useMemo(() => summarizeSessions(studySessions), [studySessions]);
  const selected = summary.byWeek.get(chosenWeek) ?? summary.weeks.at(-1);

  const courseData = useMemo(() => {
    const rows = selected?.courses ?? [];
    return rows.map((entry, idx) => {
      const courseId = entry.key.startsWith('course/') ? entry.key.slice(7) : null;
      const color =
        (courseId && courseColors.byId.get(courseId)) ||
        courseColors.byName.get(entry.name) ||
        FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
      return { ...entry, color };
    });
  }, [selected, courseColors]);

  const weeklySeconds = selected?.seconds ?? 0;
  const assignedCourses = courseData.filter(course => !course.unassigned);
  const topCourse = assignedCourses[0];

  return (
    <div className="animate-fade-in page-shell">
      <PageHeader
        title="Analytics"
        subtitle="Track your study trends and course distribution"
        actions={
          summary.weeks.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label htmlFor="analytics-week" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                Week
              </label>
              <select
                id="analytics-week"
                className="form-select"
                aria-label="Study week"
                value={selected?.iso ?? ''}
                onChange={(e) => setChosenWeek(e.target.value)}
                style={{ width: 'auto', minWidth: 185, padding: '0.45rem 0.75rem', fontSize: '0.86rem', fontWeight: 600 }}
              >
                {summary.weeks.map(week => (
                  <option key={week.iso} value={week.iso}>{week.label}</option>
                ))}
              </select>
            </div>
          )
        }
      />

      {status === 'error' ? (
        <StateCard
          variant="error"
          title="Couldn’t load study history"
          message="Check your connection and try again."
          action={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}
            >
              Retry
            </button>
          }
        />
      ) : loading ? (
        <StateCard variant="loading" title="Loading analytics…" />
      ) : summary.weeks.length === 0 ? (
        <StateCard
          variant="empty"
          icon={<TrendingUp size={22} />}
          title="No study sessions recorded yet"
          message="Start a focus session in the Study Timer to see your weekly trends and course breakdown here."
          action={
            <Link to="/timer" className="btn btn-primary btn-sm">
              <Timer size={15} /> Open Study Timer
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* Stats row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <StatCard
              label="Total Study Time"
              value={formatDuration(summary.totalSeconds)}
              sub={`${studySessions.length} ${studySessions.length === 1 ? 'session' : 'sessions'}`}
              icon={<Clock size={18} />}
              color="var(--accent-primary)"
            />
            <StatCard
              label="Selected Week"
              value={formatDuration(weeklySeconds)}
              sub={`${assignedCourses.length} ${assignedCourses.length === 1 ? 'course' : 'courses'}`}
              icon={<TrendingUp size={18} />}
              color="#2563EB"
            />
            {topCourse && (
              <StatCard
                label="Top Course This Week"
                value={topCourse.label}
                sub={`${formatDuration(topCourse.seconds)} logged`}
                icon={<BookOpen size={18} />}
                color={topCourse.color}
                small
              />
            )}
          </div>

          {/* Trend Chart */}
          <div className="card">
            <h2 style={{ fontSize: '0.84rem', fontWeight: 800, marginBottom: '1.25rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              Weekly Trend
            </h2>
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.weeks} margin={{ top: 8, right: 20, bottom: 5, left: -12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-tertiary)" vertical={false} />
                  <XAxis dataKey="week" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis
                    stroke="var(--text-secondary)"
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    tickFormatter={v => `${Number(v.toFixed(1))}h`}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="hours"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: 'var(--bg-secondary)', stroke: 'var(--accent-primary)', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: 'var(--accent-primary)', stroke: 'var(--bg-secondary)', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Course breakdown + Distribution */}
          <div className="analytics-breakdown-grid">
            <div className="card">
              <h2 style={{ fontSize: '0.84rem', fontWeight: 800, marginBottom: '1.25rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Course Breakdown
              </h2>

              {courseData.some(course => course.unassigned) && (
                <p className="text-muted" style={{ fontSize: '0.84rem', marginBottom: '1rem', lineHeight: 1.45 }}>
                  Unassigned history includes sessions whose original course could not be identified. Their time counts toward weekly and all-time totals.
                </p>
              )}

              {courseData.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  No sessions recorded for this week.
                </div>
              ) : (
                <div style={{ width: '100%', height: Math.max(220, courseData.length * 46 + 40) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={courseData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, bottom: 4, left: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-tertiary)" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="var(--text-secondary)"
                        tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        tickFormatter={v => `${Number(v.toFixed(1))}h`}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={130}
                        stroke="var(--text-secondary)"
                        tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        tickFormatter={v => truncateLabel(v, 18)}
                      />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--chart-cursor)' }} />
                      <Bar dataKey="hours" radius={[0, 6, 6, 0]} maxBarSize={28}>
                        {courseData.map(entry => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Distribution sidebar */}
            {courseData.length > 0 && (
              <div className="card">
                <h2 style={{ fontSize: '0.84rem', fontWeight: 800, marginBottom: '1.15rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  Distribution
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {courseData.map(data => {
                    const pct = weeklySeconds > 0 ? Math.round((data.seconds / weeklySeconds) * 100) : 0;
                    return (
                      <div key={data.key}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.3rem', fontSize: '0.83rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: data.color, flexShrink: 0 }} />
                            <span title={data.label} style={{ fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {data.label}
                            </span>
                          </div>
                          <span style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 500 }}>
                            {formatDuration(data.seconds)} · {pct}%
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 4, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: data.color,
                            borderRadius: 4,
                            transition: 'width 0.5s ease',
                          }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, sub, icon, color, small }) {
  return (
    <div className="card" style={{ position: 'relative', overflow: 'hidden', padding: '1.2rem 1.35rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.65rem' }}>
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}
        </span>
        <span style={{ color, opacity: 0.85 }}>{icon}</span>
      </div>
      <div
        title={String(value)}
        style={{
          fontSize: small ? '1.15rem' : '1.9rem',
          fontWeight: 700,
          fontFamily: "'Outfit', sans-serif",
          color: 'var(--text-primary)',
          lineHeight: 1.15,
          marginBottom: '0.25rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{sub}</div>
      <div style={{
        position: 'absolute', bottom: -20, right: -20,
        width: 76, height: 76, borderRadius: '50%',
        background: color, opacity: 0.07, pointerEvents: 'none',
      }} />
    </div>
  );
}
