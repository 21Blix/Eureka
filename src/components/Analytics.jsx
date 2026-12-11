import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Cell, CartesianGrid, PieChart, Pie
} from 'recharts';
import { startOfWeek, format, parseISO } from 'date-fns';
import { TrendingUp, Clock, BookOpen } from 'lucide-react';

const COLORS = ['#EF0107', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#6366f1'];

// Custom tooltip for charts
function ChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--bg-tertiary)',
        borderRadius: 8,
        padding: '0.6rem 1rem',
        fontSize: '0.85rem',
        boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
      }}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>{label}</p>
        <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          {payload[0].value.toFixed(2)} <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>hrs</span>
        </p>
      </div>
    );
  }
  return null;
}

export default function Analytics() {
  const { studySessions, loadStudySessions } = useData();
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const loading = status !== 'ready';

  useEffect(() => {
    let active = true;
    loadStudySessions().then(
      () => { if (active) setStatus('ready'); },
      () => { if (active) setStatus('error'); }
    );
    return () => { active = false; };
  }, [loadStudySessions, attempt]);
  const [allWeeks, setAllWeeks] = useState([]);
  const [selectedWeek, setSelectedWeek] = useState('');
  const [trendData, setTrendData] = useState([]);
  const [courseData, setCourseData] = useState([]);
  const [totalAllTime, setTotalAllTime] = useState(0);
  const [totalSessions, setTotalSessions] = useState(0);

  // Process sessions whenever studySessions or loading changes
  useEffect(() => {
    if (loading) return;

    const sessions = studySessions || [];
    setTotalSessions(sessions.length);

    const allTimeHours = sessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600;
    setTotalAllTime(allTimeHours);

    // Group by week
    const weeklyTotals = {};
    const weeksSet = new Set();

    sessions.forEach(session => {
      if (!session.date) return;
      try {
        const date = parseISO(session.date);
        const weekStart = startOfWeek(date, { weekStartsOn: 1 });
        const iso = weekStart.toISOString();
        weeksSet.add(iso);
        if (!weeklyTotals[iso]) weeklyTotals[iso] = 0;
        weeklyTotals[iso] += session.durationSeconds || 0;
      } catch (e) {
        console.warn('Could not parse date for session:', session.date);
      }
    });

    const sortedWeeksISO = Array.from(weeksSet).sort((a, b) => new Date(a) - new Date(b));
    const formattedWeeks = sortedWeeksISO.map(iso => ({
      iso,
      label: `Week of ${format(parseISO(iso), 'MMM do')}`
    }));
    setAllWeeks(formattedWeeks);

    const trend = sortedWeeksISO.map(iso => ({
      week: format(parseISO(iso), 'MMM do'),
      hours: Number((weeklyTotals[iso] / 3600).toFixed(2))
    }));
    setTrendData(trend);

    // Default to the latest week
    if (formattedWeeks.length > 0 && !selectedWeek) {
      setSelectedWeek(formattedWeeks[formattedWeeks.length - 1].iso);
    }
  }, [studySessions, loading, selectedWeek]);

  // Recalculate course breakdown for selected week
  useEffect(() => {
    if (selectedWeek && studySessions.length > 0) {
      calculateCourseData(selectedWeek, studySessions);
    } else {
      setCourseData([]);
    }
  }, [selectedWeek, studySessions]);

  function calculateCourseData(weekISO, sessions) {
    const aggregated = {};
    sessions.forEach(session => {
      if (!session.date) return;
      try {
        const date = parseISO(session.date);
        const sessionWeekStart = startOfWeek(date, { weekStartsOn: 1 }).toISOString();
        if (sessionWeekStart === weekISO) {
          const course = session.courseName || 'Unknown';
          if (!aggregated[course]) aggregated[course] = 0;
          aggregated[course] += session.durationSeconds || 0;
        }
      } catch (e) { /* ignore */ }
    });

    const chartData = Object.keys(aggregated)
      .map(course => ({ name: course, hours: Number((aggregated[course] / 3600).toFixed(2)) }))
      .sort((a, b) => b.hours - a.hours);
    setCourseData(chartData);
  }

  const weeklyHours = courseData.reduce((acc, c) => acc + c.hours, 0);
  const topCourse = courseData.length > 0 ? courseData[0] : null;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>Analytics</h1>
          <p className="text-muted">Track your study trends and course distribution</p>
        </div>

        {allWeeks.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--bg-tertiary)',
            borderRadius: 10, padding: '0.4rem 0.75rem 0.4rem 1rem'
          }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Week:</span>
            <select
              style={{
                border: 'none', background: 'transparent', color: 'var(--text-primary)',
                fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: '0.85rem',
                cursor: 'pointer', outline: 'none', minWidth: 150
              }}
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
            >
              {allWeeks.map(week => (
                <option key={week.iso} value={week.iso}>{week.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {status === 'error' ? (
        <div role="alert">
          Couldn’t load study history.{' '}
          <button onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}>Retry</button>
        </div>
      ) : loading ? (
        <div style={{ color: 'var(--text-secondary)', padding: '2rem' }}>Loading analytics...</div>
      ) : trendData.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <TrendingUp size={48} style={{ margin: '0 auto 1rem', opacity: 0.2 }} />
          <p style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>No study sessions recorded yet.</p>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Head over to the Study Timer to track your first session!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* Stats row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <StatCard
              label="Total Study Time"
              value={`${totalAllTime.toFixed(1)}h`}
              sub={`${totalSessions} sessions`}
              icon={<Clock size={20} />}
              color="#EF0107"
            />
            <StatCard
              label="This Week"
              value={`${weeklyHours.toFixed(1)}h`}
              sub={`${courseData.length} courses`}
              icon={<TrendingUp size={20} />}
              color="#8b5cf6"
            />
            {topCourse && (
              <StatCard
                label="Top Course This Week"
                value={topCourse.name}
                sub={`${topCourse.hours}h logged`}
                icon={<BookOpen size={20} />}
                color="#06b6d4"
                small
              />
            )}
          </div>

          {/* Trend Chart */}
          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.5rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Weekly Trend
            </h3>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-tertiary)" vertical={false} />
                  <XAxis dataKey="week" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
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

          {/* Course breakdown */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '1.5rem', alignItems: 'start' }}>
            <div className="card" style={{ flex: 1 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.5rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Course Breakdown
              </h3>

              {courseData.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  No sessions recorded for this week.
                </div>
              ) : (
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={courseData} margin={{ top: 5, right: 5, bottom: 35, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-tertiary)" vertical={false} />
                      <XAxis
                        dataKey="name"
                        stroke="var(--text-secondary)"
                        tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                        interval={0}
                        angle={-30}
                        textAnchor="end"
                      />
                      <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="hours" radius={[5, 5, 0, 0]}>
                        {courseData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Distribution sidebar */}
            {courseData.length > 0 && (
              <div className="card" style={{ minWidth: 200 }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.25rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Distribution
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {courseData.map((data, idx) => {
                    const pct = weeklyHours > 0 ? Math.round((data.hours / weeklyHours) * 100) : 0;
                    return (
                      <div key={data.name}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: COLORS[idx % COLORS.length], flexShrink: 0 }} />
                            <span style={{ fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 110 }}>{data.name}</span>
                          </div>
                          <span style={{ color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>{data.hours}h</span>
                        </div>
                        {/* Mini progress bar */}
                        <div style={{ height: 4, borderRadius: 4, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: COLORS[idx % COLORS.length],
                            borderRadius: 4,
                            transition: 'width 0.5s ease'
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
    <div className="card" style={{ position: 'relative', overflow: 'hidden', padding: '1.25rem 1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
        <span style={{ color, opacity: 0.7 }}>{icon}</span>
      </div>
      <div style={{
        fontSize: small ? '1.1rem' : '2rem',
        fontWeight: 700,
        fontFamily: "'Outfit', sans-serif",
        color: 'var(--text-primary)',
        lineHeight: 1.1,
        marginBottom: '0.3rem',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {value}
      </div>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{sub}</div>
      {/* Accent glow */}
      <div style={{
        position: 'absolute', bottom: -20, right: -20,
        width: 80, height: 80, borderRadius: '50%',
        background: color, opacity: 0.06
      }} />
    </div>
  );
}
