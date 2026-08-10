import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek, parse, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CheckCircle2, Play, ArrowRight, Zap } from 'lucide-react';

const FALLBACK_QUOTES = [
  { q: "The only way to do great work is to love what you do.", a: "Steve Jobs" },
  { q: "Believe you can and you're halfway there.", a: "Theodore Roosevelt" },
  { q: "It always seems impossible until it's done.", a: "Nelson Mandela" },
  { q: "The secret of getting ahead is getting started.", a: "Mark Twain" },
  { q: "Learning never exhausts the mind.", a: "Leonardo da Vinci" },
  { q: "Act as if what you do makes a difference. It does.", a: "William James" },
  { q: "Success is not final, failure is not fatal: it is the courage to continue that counts.", a: "Winston Churchill" },
  { q: "An investment in knowledge pays the best interest.", a: "Benjamin Franklin" },
  { q: "The beautiful thing about learning is that no one can take it away from you.", a: "B.B. King" },
  { q: "Education is not the filling of a pail, but the lighting of a fire.", a: "W.B. Yeats" },
  { q: "The more that you read, the more things you will know.", a: "Dr. Seuss" },
  { q: "Push yourself, because no one else is going to do it for you.", a: "Unknown" },
  { q: "Great things never come from comfort zones.", a: "Unknown" },
  { q: "Dream it. Wish it. Do it.", a: "Unknown" },
  { q: "Don't watch the clock; do what it does. Keep going.", a: "Sam Levenson" },
  { q: "Success usually comes to those who are too busy to be looking for it.", a: "Henry David Thoreau" },
  { q: "Hard work beats talent when talent doesn't work hard.", a: "Tim Notke" },
  { q: "The expert in anything was once a beginner.", a: "Helen Hayes" },
  { q: "Strive for progress, not perfection.", a: "Unknown" },
  { q: "Small daily improvements are the key to staggering long-term results.", a: "Unknown" },
];

function randomFallback() {
  return FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
}

export default function Dashboard() {
  const { currentUser } = useAuth();
  const { courses, timetable, tasks, loading } = useData();
  const [quote, setQuote] = useState(randomFallback); // show immediately — no flicker
  const [currentTime, setCurrentTime] = useState(new Date());

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateStr = format(today, 'MMMM d, yyyy');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Try to fetch a fresh quote in the background with a hard 4-second timeout.
    // The fallback is already shown, so this is purely a silent upgrade.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    async function tryFetchQuote() {
      try {
        const r = await fetch('https://zenquotes.io/api/random', { signal: controller.signal });
        if (r.ok) {
          const d = await r.json();
          if (d?.[0]?.q) { setQuote({ q: d[0].q, a: d[0].a }); }
        }
      } catch (_) {
        // Silently fall back — the initial fallback quote is already displayed.
      } finally {
        clearTimeout(timeoutId);
      }
    }

    tryFetchQuote();
    return () => { controller.abort(); clearTimeout(timeoutId); };
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', flexDirection: 'column', gap: '1rem' }}>
        <div className="animate-spin-slow"><Clock size={28} style={{ color: 'var(--accent-primary)' }} /></div>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Loading...</span>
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
      } catch (_) { statusMsg = cls.startTime; }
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
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString();
  const weekTasks = tasks.filter(t => t.weekStart === currentStart);
  const pending = weekTasks.filter(t => !t.completed).length;
  const completed = weekTasks.filter(t => t.completed).length;
  const total = pending + completed;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

  return (
    <div className="animate-fade-in db-shell" style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* ═══════════════════════════════════════════════
          HERO — full-width dark accent panel
      ═══════════════════════════════════════════════ */}
      <div className="db-hero" style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--bg-tertiary)',
        borderRadius: 20,
        padding: '0',
        marginBottom: '2rem',
        overflow: 'hidden',
        position: 'relative',
      }}>
        {/* Decorative accent glow */}
        <div style={{
          position: 'absolute', top: '-60px', right: '-60px',
          width: 280, height: 280, borderRadius: '50%',
          background: 'var(--accent-primary)',
          opacity: 0.06, filter: 'blur(60px)',
          pointerEvents: 'none',
        }} />

        {/* Hero body */}
        <div className="db-hero-body">
          {/* Left — Greeting */}
          <div className="db-hero-greeting">
            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
              {dayName} · {dateStr}
            </p>
            <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1, marginBottom: '0.5rem', letterSpacing: '-0.03em' }}>
              Good {getTimeOfDay()}!
            </h1>
            {quote && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontStyle: 'italic', maxWidth: 340, lineHeight: 1.6, marginTop: '0.75rem' }}>
                "{quote.q}"
                <span style={{ display: 'block', marginTop: '0.3rem', fontStyle: 'normal', fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.72rem', letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.7 }}>
                  — {quote.a}
                </span>
              </p>
            )}
          </div>

          {/* Divider */}
          <div className="db-hero-divider" />

          {/* Right — Next class */}
          <div className="db-hero-next">
            <p style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
              Up Next
            </p>
            {nextClass ? (
              <div>
                {/* Status badge */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem' }}>
                  <div style={{
                    width: 7, height: 7, borderRadius: '50%',
                    backgroundColor: nextClass.isLive ? '#4ade80' : nextClass.color,
                    boxShadow: nextClass.isLive ? '0 0 8px #4ade80' : 'none',
                  }} className={nextClass.isLive ? 'animate-pulse' : ''} />
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em',
                    color: nextClass.isLive ? 'var(--success)' : 'var(--text-secondary)',
                  }}>
                    {nextClass.isLive ? 'Live Now' : nextClass.statusMsg}
                  </span>
                </div>
                <h2 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.4rem, 3vw, 2rem)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.15, letterSpacing: '-0.02em', marginBottom: '0.5rem' }}>
                  {nextClass.courseName}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  <Clock size={14} />
                  {nextClass.startTime} — {nextClass.endTime}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                  <CheckCircle2 size={16} style={{ color: '#4ade80' }} />
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#4ade80', textTransform: 'uppercase', letterSpacing: '0.08em' }}>All Clear</span>
                </div>
                <p style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>No classes left today</p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.3rem' }}>Enjoy your free time.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════
          DATA PANELS — 3 equal columns below hero
      ═══════════════════════════════════════════════ */}
      <div className="db-panels">

        {/* Panel 1 — Schedule */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">Today's Schedule</span>
            </div>
            <Link to="/timetable" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none', transition: 'color 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--accent-primary)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            >
              Manage <ArrowRight size={13} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: 1 }}>
            {todayClasses.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--text-secondary)' }}>
                <span style={{ fontSize: '1.6rem' }}>🎉</span>
                <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>No classes today</p>
              </div>
            ) : (
              todayClasses.map(cls => {
                const done = cls.status === 'finished';
                return (
                  <div key={cls.id} style={{
                    display: 'flex', alignItems: 'center', gap: '0.75rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 10,
                    background: done ? 'transparent' : 'var(--bg-primary)',
                    border: `1px solid ${done ? 'transparent' : `color-mix(in srgb, ${cls.color} 20%, var(--bg-tertiary))`}`,
                    opacity: done ? 0.45 : 1,
                    transition: 'all 0.2s',
                    boxShadow: cls.isLive ? `0 0 0 1px ${cls.color}40, 0 4px 12px ${cls.color}15` : 'none',
                  }}>
                    <div style={{
                      width: 4, alignSelf: 'stretch', borderRadius: 4, flexShrink: 0,
                      backgroundColor: cls.color,
                      opacity: done ? 0.4 : 1,
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cls.courseName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, marginTop: '0.1rem' }}>
                        {cls.startTime} – {cls.endTime}
                      </div>
                    </div>
                    <div style={{
                      fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em',
                      padding: '0.15rem 0.5rem', borderRadius: 999,
                      color: cls.isLive ? '#fff' : done ? 'var(--text-secondary)' : cls.color,
                      background: cls.isLive ? '#ef4444' : done ? 'var(--bg-tertiary)' : `color-mix(in srgb, ${cls.color} 12%, transparent)`,
                      flexShrink: 0,
                    }}>
                      {cls.statusMsg}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Panel 2 — Tasks */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
              <span className="db-panel-title">This Week</span>
            </div>
            <Link to="/tasks" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none', transition: 'color 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--accent-primary)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            >
              View Tasks <ArrowRight size={13} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', flex: 1, justifyContent: 'center' }}>
            {/* Progress ring area */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <svg width={80} height={80} viewBox="0 0 80 80" style={{ flexShrink: 0 }}>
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
                  style={{ transition: 'stroke-dashoffset 1s ease' }}
                />
                <text x="40" y="40" textAnchor="middle" dominantBaseline="central"
                  style={{ fontFamily: "'Outfit', sans-serif", fontSize: 16, fontWeight: 800, fill: 'var(--text-primary)' }}>
                  {progress}%
                </text>
              </svg>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>Weekly Progress</p>
                <p style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                  {completed}<span style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 600 }}>/{total}</span>
                </p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>tasks done</p>
              </div>
            </div>

            {/* Divider */}
            <div style={{ height: 1, background: 'var(--bg-tertiary)' }} />

            {/* Pending & completed */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div style={{ padding: '0.9rem', borderRadius: 12, background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: '2rem', fontWeight: 800, color: 'var(--warning)', lineHeight: 1 }}>{pending}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Pending</div>
              </div>
              <div style={{ padding: '0.9rem', borderRadius: 12, background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Outfit', sans-serif", fontSize: '2rem', fontWeight: 800, color: 'var(--success)', lineHeight: 1 }}>{completed}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: '0.25rem' }}>Done</div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3 — Actions */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">Quick Actions</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, justifyContent: 'center' }}>
            <Link to="/timer" style={{ textDecoration: 'none' }}>
              <div className="db-action-card" style={{ '--action-color': 'var(--accent-primary)', '--action-bg': 'rgba(239,1,7,0.08)' }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: 'rgba(239,1,7,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--accent-primary)', transition: 'all 0.2s',
                }}>
                  <Play size={20} fill="currentColor" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.15rem' }}>Focus Session</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>Start a timed study block</div>
                </div>
                <ArrowRight size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/tasks" style={{ textDecoration: 'none' }}>
              <div className="db-action-card" style={{ '--action-color': 'var(--success)', '--action-bg': 'rgba(34,197,94,0.08)' }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: 'rgba(34,197,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--success)', transition: 'all 0.2s',
                }}>
                  <CheckCircle2 size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.15rem' }}>Weekly Tasks</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>Check off your task list</div>
                </div>
                <ArrowRight size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/analytics" style={{ textDecoration: 'none' }}>
              <div className="db-action-card" style={{ '--action-color': '#818cf8', '--action-bg': 'rgba(129,140,248,0.08)' }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: 'rgba(129,140,248,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#818cf8', transition: 'all 0.2s',
                }}>
                  <Zap size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.15rem' }}>Analytics</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>View your study insights</div>
                </div>
                <ArrowRight size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </div>
            </Link>

            <Link to="/courses" style={{ textDecoration: 'none' }}>
              <div className="db-action-card" style={{ '--action-color': '#f59e0b', '--action-bg': 'rgba(245,158,11,0.08)' }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#f59e0b', transition: 'all 0.2s',
                }}>
                  <BookOpen size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.15rem' }}>Courses</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>Manage your subjects</div>
                </div>
                <ArrowRight size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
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
