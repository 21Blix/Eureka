import React, { useState, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTimer } from '../context/TimerContext';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  Timer,
  BarChart2,
  BookOpen,
  Library,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Play,
  Pause,
  Save,
  AlertTriangle,
} from 'lucide-react';

// ── Nav guard modal ──────────────────────────────────────────────────────────
function NavGuardModal({ targetPath, onConfirm, onCancel, courseName, timeDisplay }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
      animation: 'fadeIn 0.15s ease'
    }}>
      <div className="card" style={{
        maxWidth: 420, width: '100%', padding: '2rem',
        borderColor: 'rgba(239,68,68,0.3)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.4)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <AlertTriangle size={20} style={{ color: 'var(--danger)' }} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Active Study Session</h3>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {courseName} · {timeDisplay}
            </p>
          </div>
        </div>

        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
          Your timer is still running. If you navigate away, the timer will <strong style={{ color: 'var(--text-primary)' }}>keep running</strong> in the background — but you haven't saved this session yet.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button
            onClick={onCancel}
            className="btn btn-primary"
            style={{ width: '100%' }}
          >
            Stay on Timer
          </button>
          <button
            onClick={onConfirm}
            style={{
              width: '100%', padding: '0.65rem 1.25rem',
              border: '1px solid var(--bg-tertiary)',
              borderRadius: 6, background: 'transparent',
              color: 'var(--text-secondary)', cursor: 'pointer',
              fontFamily: "'Inter', sans-serif", fontSize: '0.9rem',
              fontWeight: 500, transition: 'all 0.15s'
            }}
            onMouseEnter={e => { e.target.style.background = 'var(--bg-tertiary)'; e.target.style.color = 'var(--text-primary)'; }}
            onMouseLeave={e => { e.target.style.background = 'transparent'; e.target.style.color = 'var(--text-secondary)'; }}
          >
            Navigate anyway (timer keeps running)
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Floating mini-timer bar ──────────────────────────────────────────────────
function FloatingSessionBar({ displaySeconds, isActive, selectedCourse, selectedCourseColor, onToggle, onSave, onGoToTimer }) {
  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const canSave = displaySeconds >= 60 && !isActive;

  return (
    <div style={{
      position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 500,
      display: 'flex', alignItems: 'center', gap: '0.75rem',
      background: 'var(--bg-secondary)',
      border: `1px solid ${isActive ? selectedCourseColor + '60' : 'var(--bg-tertiary)'}`,
      borderRadius: 16,
      padding: '0.65rem 1rem',
      boxShadow: `0 8px 32px rgba(0,0,0,0.25)${isActive ? `, 0 0 0 1px ${selectedCourseColor}30` : ''}`,
      backdropFilter: 'blur(8px)',
      animation: 'fadeIn 0.3s ease',
      cursor: 'default',
      minWidth: 220,
    }}>
      {/* Color dot + course name */}
      <div
        onClick={onGoToTimer}
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, cursor: 'pointer', minWidth: 0 }}
        title="Go to Timer"
      >
        <div style={{
          width: 8, height: 8, borderRadius: '50%',
          backgroundColor: selectedCourseColor,
          flexShrink: 0,
          boxShadow: isActive ? `0 0 6px ${selectedCourseColor}` : 'none',
          animation: isActive ? 'pulse-dot 1.5s ease-in-out infinite' : 'none'
        }} />
        <span style={{
          fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
        }}>
          {selectedCourse}
        </span>
      </div>

      {/* Time display */}
      <span style={{
        fontFamily: "'Outfit', sans-serif",
        fontSize: '1rem', fontWeight: 700,
        color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.02em',
        flexShrink: 0
      }}>
        {formatTime(displaySeconds)}
      </span>

      {/* Pause/Resume */}
      <button
        onClick={onToggle}
        title={isActive ? 'Pause' : 'Resume'}
        style={{
          width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
          border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: isActive ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
          color: isActive ? 'var(--danger)' : 'var(--success)',
          cursor: 'pointer', transition: 'all 0.15s'
        }}
      >
        {isActive ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
      </button>

      {/* Save */}
      <button
        onClick={onSave}
        disabled={!canSave}
        title={canSave ? 'Save Session' : 'Pause first to save'}
        style={{
          width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
          border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: canSave ? 'rgba(99,102,241,0.12)' : 'transparent',
          color: canSave ? '#6366f1' : 'var(--bg-tertiary)',
          cursor: canSave ? 'pointer' : 'not-allowed', transition: 'all 0.15s'
        }}
      >
        <Save size={14} />
      </button>
    </div>
  );
}

// ── Layout ───────────────────────────────────────────────────────────────────
export default function Layout() {
  const { logout, currentUser } = useAuth();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    const t = localStorage.getItem('eureka-theme') || 'light';
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    return t;
  });

  // Nav guard state
  const [guardTarget, setGuardTarget] = useState(null); // path user wants to go to

  const {
    isActive, displaySeconds, selectedCourse, selectedCourseColor,
    startTimer, pauseTimer, saveSession
  } = useTimer();

  const sessionRunning = isActive || displaySeconds > 0;

  function toggleTheme() {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (next === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
      localStorage.setItem('eureka-theme', next);
      return next;
    });
  }

  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  }

  // Intercept nav links when session is running
  function handleNavClick(e, path) {
    if (sessionRunning && path !== '/timer') {
      e.preventDefault();
      setGuardTarget(path);
    }
  }

  function formatTime(totalSeconds) {
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const h = Math.floor(totalSeconds / 3600);
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  async function handleBarSave() {
    const result = await saveSession(currentUser.uid);
    if (!result.ok) {
      if (result.reason === 'too_short') alert('Minimum 1 minute to save.');
      else if (result.reason === 'no_course') alert('No course selected.');
    }
  }

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Courses', path: '/courses', icon: Library },
    { name: 'Timetable', path: '/timetable', icon: Calendar },
    { name: 'Weekly Tasks', path: '/tasks', icon: CheckSquare },
    { name: 'Study Timer', path: '/timer', icon: Timer },
    { name: 'Analytics', path: '/analytics', icon: BarChart2 },
  ];

  return (
    <div className="app-container">
      {/* Navigation guard modal */}
      {guardTarget && (
        <NavGuardModal
          targetPath={guardTarget}
          courseName={selectedCourse}
          timeDisplay={formatTime(displaySeconds)}
          onCancel={() => setGuardTarget(null)}
          onConfirm={() => {
            navigate(guardTarget);
            setIsSidebarOpen(false);
            setGuardTarget(null);
          }}
        />
      )}

      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded bg-text-primary">
            <BookOpen size={16} color="var(--bg-primary)" />
          </div>
          <h2 className="text-xl m-0 text-text-primary font-bold tracking-tight">Eureka</h2>
        </div>
        <div className="flex gap-2">
          <button className="btn-icon" onClick={toggleTheme}>
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <button className="btn-icon" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      <div
        className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      />

      <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="flex items-center justify-between mb-10 px-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded bg-text-primary">
              <BookOpen size={16} color="var(--bg-primary)" />
            </div>
            <h2 className="text-xl m-0 text-text-primary font-bold tracking-tight">Eureka</h2>
          </div>
          <button
            className="btn-icon"
            onClick={() => setIsSidebarOpen(false)}
            style={{ display: window.innerWidth <= 768 ? 'block' : 'none' }}
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={(e) => {
                handleNavClick(e, item.path);
                if (!guardTarget) setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `flex items-center gap-4 px-4 py-3 transition-all ${
                  isActive
                    ? 'font-semibold text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`
              }
              style={({ isActive }) =>
                isActive
                  ? { borderLeft: '3px solid var(--accent-primary)', marginLeft: '-2px' }
                  : { borderLeft: '3px solid transparent', marginLeft: '-2px' }
              }
            >
              <item.icon size={18} />
              {item.name}
              {/* Live indicator on Study Timer nav item */}
              {item.path === '/timer' && sessionRunning && (
                <span style={{
                  marginLeft: 'auto', fontSize: '0.7rem', fontWeight: 700,
                  color: isActive ? 'var(--danger)' : 'var(--success)',
                  background: isActive ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
                  padding: '0.1rem 0.5rem', borderRadius: 999,
                  fontVariantNumeric: 'tabular-nums'
                }}>
                  {isActive ? '● LIVE' : '⏸ PAUSED'}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-bg-tertiary flex flex-col">
          <div className="mx-2 my-2 p-4 rounded-xl bg-bg-primary/50 border border-bg-tertiary flex flex-col gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[10px] font-bold text-text-secondary uppercase tracking-widest">Account</span>
              <span className="text-sm font-semibold text-text-primary truncate" title={currentUser?.email}>
                {currentUser?.email}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-text-secondary hover:text-text-primary bg-bg-secondary hover:bg-bg-tertiary border border-bg-tertiary transition-all cursor-pointer text-xs font-medium"
                title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              >
                {theme === 'light' ? (
                  <>
                    <Moon size={14} className="text-text-secondary" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun size={14} className="text-warning animate-spin-slow" />
                    <span>Light</span>
                  </>
                )}
              </button>

              <button
                onClick={handleLogout}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-text-secondary hover:text-danger bg-bg-secondary hover:bg-danger/5 border border-bg-tertiary hover:border-danger/30 transition-all cursor-pointer text-xs font-medium"
                title="Sign Out"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>

      {/* Floating session bar — shown on every page when timer is active/paused */}
      {sessionRunning && (
        <FloatingSessionBar
          displaySeconds={displaySeconds}
          isActive={isActive}
          selectedCourse={selectedCourse}
          selectedCourseColor={selectedCourseColor}
          onToggle={() => isActive ? pauseTimer() : startTimer()}
          onSave={handleBarSave}
          onGoToTimer={() => navigate('/timer')}
        />
      )}

      {/* Pulse dot animation */}
      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(0.75); }
        }
      `}</style>
    </div>
  );
}
