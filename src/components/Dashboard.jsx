import React, { useState, useEffect } from 'react';
import { studyWeek } from '../context/retry-safe';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { format, parse, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, CheckCircle2, Play, ArrowRight, BarChart2, Calendar } from 'lucide-react';
import StateCard from './StateCard';

const STUDY_QUOTES = [
  { q: 'Small, steady sessions beat last-minute marathons every time.', a: 'Study Principle' },
  { q: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', a: 'Will Durant' },
  { q: 'The secret of getting ahead is getting started.', a: 'Mark Twain' },
  { q: 'Focus on the next twenty-five minutes; the rest of the week will follow.', a: 'Deep Work' },
  { q: 'Understanding beats memorization—explain it simply to prove you know it.', a: 'Richard Feynman' },
  { q: 'Consistency compounds faster than intensity.', a: 'Academic Note' },
  { q: 'Success is the sum of small efforts, repeated day in and day out.', a: 'Robert Collier' },
  { q: 'Start where you are. Use what you have. Do what you can.', a: 'Arthur Ashe' },
  { q: 'An hour of focused study is worth three hours of distracted scrolling.', a: 'Focus Rule' },
  { q: 'Review today what you learned today, and tomorrow will feel effortless.', a: 'Spaced Repetition' },
  { q: 'Clarity comes from action, not from staring at the syllabus.', a: 'Study Principle' },
  { q: 'Every expert was once a beginner who kept showing up.', a: 'Helen Hayes' },
];

export default function Dashboard() {
  const { courses, timetable, tasks, loading, error, retry } = usePlanningScreen('dashboard');
  const [quote] = useState(() => STUDY_QUOTES[Math.floor(Math.random() * STUDY_QUOTES.length)]);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateStr = format(today, 'MMMM d, yyyy');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (error) return <PlanningError retry={retry} />;
  if (loading) {
    return (
      <div className="page-shell">
        <StateCard variant="loading" title="Loading your dashboard…" />
      </div>
    );
  }

  // — Process timetable —
  const todayClasses = timetable
    .filter(cls => cls.day === dayName)
    .map(cls => {
      const courseInfo = courses.find(c => c.id === cls.courseId);
      let status = 'upcoming', statusMsg = '', isLive = false;
      try {
        const st = parse(cls.startTime, 'HH:mm', currentTime);
        const et = parse(cls.endTime, 'HH:mm', currentTime);
        if (isAfter(currentTime, et)) {
          status = 'finished'; statusMsg = 'Done';
        } else if (isAfter(currentTime, st) && isBefore(currentTime, et)) {
          status = 'live'; isLive = true;
          const m = differenceInMinutes(et, currentTime);
          statusMsg = `${m}m left`;
        } else {
          status = 'upcoming';
          const m = differenceInMinutes(st, currentTime);
          statusMsg = m <= 60 && m > 0 ? `in ${m}m` : cls.startTime;
        }
      } catch {
        statusMsg = cls.startTime;
      }
      return {
        id: cls.id, ...cls,
        courseName: courseInfo?.name ?? (cls.name || 'Unknown'),
        color: courseInfo?.color ?? (cls.color || 'var(--accent-primary)'),
        status, statusMsg, isLive
      };
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const nextClass = todayClasses.find(c => c.status === 'live' || c.status === 'upcoming');

  // — Tasks —
  const currentStart = studyWeek();
  const weekTasks = tasks.filter(t => t.weekStart === currentStart);
  const pending = weekTasks.filter(t => !t.completed).length;
  const completed = weekTasks.filter(t => t.completed).length;
  const total = pending + completed;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="animate-fade-in page-shell db-shell">

      {/* ── Hero Banner ── */}
      <div className="db-hero" style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--bg-tertiary)',
        borderRadius: 'var(--radius-panel)',
        padding: 0,
        marginBottom: '1.5rem',
        overflow: 'hidden',
        position: 'relative',
      }}>
        <div style={{
          position: 'absolute', top: '-60px', right: '-60px',
          width: 260, height: 260, borderRadius: '50%',
          background: 'var(--accent-primary)',
          opacity: 0.05, filter: 'blur(60px)',
          pointerEvents: 'none',
        }} />

        <div className="db-hero-body">
          {/* Left — Greeting */}
          <div className="db-hero-greeting">
            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
              {dayName} · {dateStr}
            </p>
            <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.7rem, 3.2vw, 2.5rem)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.12, marginBottom: '0.45rem', letterSpacing: '-0.03em' }}>
              Good {getTimeOfDay()}!
            </h1>
            {quote && (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontStyle: 'italic', maxWidth: 380, lineHeight: 1.55, marginTop: '0.6rem' }}>
                &ldquo;{quote.q}&rdquo;
                <span style={{ display: 'block', marginTop: '0.25rem', fontStyle: 'normal', fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.7rem', letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.75 }}>
                  — {quote.a}
                </span>
              </p>
            )}
          </div>

          <div className="db-hero-divider" />

          {/* Right — Next class */}
          <div className="db-hero-next">
            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.65rem' }}>
              Up Next
            </p>
            {nextClass ? (
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  <span
                    className={nextClass.isLive ? 'pulse-dot' : undefined}
                    style={{
                      width: 8, height: 8, borderRadius: '50%',
                      backgroundColor: nextClass.isLive ? 'var(--success-text)' : nextClass.color,
                    }}
                  />
                  <span style={{
                    fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em',
                    color: nextClass.isLive ? 'var(--success-text)' : 'var(--text-secondary)',
                  }}>
                    {nextClass.isLive ? 'Live Now' : nextClass.statusMsg}
                  </span>
                </div>
                <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.3rem, 2.6vw, 1.85rem)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.15, letterSpacing: '-0.02em', marginBottom: '0.45rem' }}>
                  {nextClass.courseName}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  <Clock size={14} />
                  {nextClass.startTime} — {nextClass.endTime}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                  <CheckCircle2 size={16} style={{ color: 'var(--success-text)' }} />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--success-text)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    All Clear
                  </span>
                </div>
                <p style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  No classes left today
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.3rem' }}>
                  {timetable.length === 0
                    ? 'Add your weekly classes to see upcoming sessions here.'
                    : 'Enjoy your free time or start a focus session.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Data Panels ── */}
      <div className="db-panels">

        {/* Panel 1 — Schedule */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)', flexShrink: 0 }} />
              <span className="db-panel-title">Today&apos;s Schedule</span>
            </div>
            <Link to="/timetable" className="link-subtle">
              Manage <ArrowRight size={13} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: 1 }}>
            {todayClasses.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', padding: '1.75rem 1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <Calendar size={28} style={{ opacity: 0.35 }} />
                <p style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>No classes today</p>
                {timetable.length === 0 && (
                  <Link to="/timetable" className="btn btn-secondary btn-sm">
                    Set up timetable
                  </Link>
                )}
              </div>
            ) : (
              todayClasses.map(cls => {
                const done = cls.status === 'finished';
                return (
                  <div key={cls.id} style={{
                    display: 'flex', alignItems: 'center', gap: '0.7rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-item)',
                    background: done ? 'transparent' : 'var(--bg-primary)',
                    border: `1px solid ${done ? 'transparent' : 'var(--bg-tertiary)'}`,
                    borderLeft: `4px solid ${cls.color}`,
                    opacity: done ? 0.5 : 1,
                    boxShadow: cls.isLive ? `0 0 0 1px color-mix(in srgb, ${cls.color} 35%, transparent)` : 'none',
                    minWidth: 0,
                  }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cls.courseName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '0.1rem' }}>
                        {cls.startTime} – {cls.endTime}
                      </div>
                    </div>
                    <span style={{
                      fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em',
                      padding: '0.2rem 0.5rem', borderRadius: 999,
                      color: cls.isLive ? '#ffffff' : 'var(--text-primary)',
                      background: cls.isLive ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                      border: cls.isLive ? '1px solid transparent' : '1px solid var(--bg-tertiary)',
                      flexShrink: 0, whiteSpace: 'nowrap',
                    }}>
                      {cls.statusMsg}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Panel 2 — Tasks */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)', flexShrink: 0 }} />
              <span className="db-panel-title">This Week</span>
            </div>
            <Link to="/tasks" className="link-subtle">
              View Tasks <ArrowRight size={13} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1, justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem' }}>
              <svg width={78} height={78} viewBox="0 0 80 80" style={{ flexShrink: 0 }} aria-hidden="true">
                <circle cx="40" cy="40" r="32" fill="none" stroke="var(--bg-tertiary)" strokeWidth="6" />
                <circle
                  cx="40" cy="40" r="32"
                  fill="none"
                  stroke="var(--success)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 32}`}
                  strokeDashoffset={`${2 * Math.PI * 32 * (1 - progress / 100)}`}
                  transform="rotate(-90 40 40)"
                  style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                />
                <text x="40" y="40" textAnchor="middle" dominantBaseline="central"
                  style={{ fontFamily: "'Outfit', sans-serif", fontSize: 16, fontWeight: 800, fill: 'var(--text-primary)' }}>
                  {progress}%
                </text>
              </svg>
              <div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.3rem' }}>
                  Weekly Progress
                </p>
                <p style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                  {completed}<span style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 600 }}>/{total}</span>
                </p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>tasks done</p>
              </div>
            </div>

            <div style={{ height: 1, background: 'var(--bg-tertiary)' }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem' }}>
              <div style={{ padding: '0.85rem', borderRadius: 'var(--radius-item)', background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.85rem', fontWeight: 800, color: 'var(--warning-text)', lineHeight: 1 }}>{pending}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Pending</div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: 'var(--radius-item)', background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.85rem', fontWeight: 800, color: 'var(--success-text)', lineHeight: 1 }}>{completed}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Done</div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3 — Quick Actions */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)', flexShrink: 0 }} />
              <span className="db-panel-title">Quick Actions</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', flex: 1, justifyContent: 'center' }}>
            <Link to="/timer" className="db-action-link">
              <div className="db-action-card">
                <div style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: 'color-mix(in srgb, var(--accent-primary) 12%, transparent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--accent-primary)',
                }}>
                  <Play size={18} fill="currentColor" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>Focus Session</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Start a timed study block</div>
                </div>
                <ArrowRight size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/tasks" className="db-action-link">
              <div className="db-action-card">
                <div style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: 'color-mix(in srgb, var(--success) 12%, transparent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--success-text)',
                }}>
                  <CheckCircle2 size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>Weekly Tasks</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Check off your task list</div>
                </div>
                <ArrowRight size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/analytics" className="db-action-link">
              <div className="db-action-card">
                <div style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: 'var(--bg-tertiary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--text-primary)',
                }}>
                  <BarChart2 size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>Analytics</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>View your study insights</div>
                </div>
                <ArrowRight size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/courses" className="db-action-link">
              <div className="db-action-card">
                <div style={{
                  width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                  background: 'color-mix(in srgb, var(--warning) 14%, transparent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--warning-text)',
                }}>
                  <BookOpen size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>Courses</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Manage your subjects</div>
                </div>
                <ArrowRight size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}
