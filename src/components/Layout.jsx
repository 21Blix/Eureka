import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTimer } from '../context/TimerContext';
import { hasCompletedWalkthrough, markWalkthroughCompleted } from '../context/walkthrough';
import AppWalkthrough from './AppWalkthrough';
import EurekaLogo from './EurekaLogo';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  Timer,
  BarChart2,
  Library,
  Share2,
  Info,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Play,
  Pause,
  Save,
  AlertTriangle,
  Compass,
} from 'lucide-react';

// ── Nav guard modal ──────────────────────────────────────────────────────────
function NavGuardModal({ targetPath: _targetPath, onConfirm, onCancel, courseName, timeDisplay }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="nav-guard-title">
      <div className="modal-card" style={{ borderColor: 'color-mix(in srgb, var(--danger) 30%, var(--bg-tertiary))' }}>
        <div className="modal-header">
          <div className="modal-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 id="nav-guard-title" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              Active Study Session
            </h3>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {courseName} · {timeDisplay}
            </p>
          </div>
        </div>

        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.4rem', lineHeight: 1.5 }}>
          Your timer is still running. If you navigate away, the timer will{' '}
          <strong style={{ color: 'var(--text-primary)' }}>keep running</strong> in the background —
          but you haven&apos;t saved this session yet.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <button type="button" onClick={onCancel} className="btn btn-primary w-full">
            Stay on Timer
          </button>
          <button type="button" onClick={onConfirm} className="btn btn-secondary w-full">
            Navigate anyway (timer keeps running)
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Floating mini-timer bar ──────────────────────────────────────────────────
function FloatingSessionBar({
  displaySeconds,
  isActive,
  selectedCourse,
  selectedCourseColor,
  feedback,
  onToggle,
  onSave,
  onGoToTimer,
}) {
  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const canSave = displaySeconds >= 60 && !isActive;

  return (
    <div
      className="floating-timer-bar"
      style={{
        borderColor: isActive ? `color-mix(in srgb, ${selectedCourseColor} 45%, var(--bg-tertiary))` : undefined,
      }}
    >
      <button
        type="button"
        onClick={onGoToTimer}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          flex: 1,
          minWidth: 0,
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          textAlign: 'left',
        }}
        title="Go to Study Timer"
      >
        <span
          className={isActive ? 'pulse-dot' : undefined}
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: selectedCourseColor,
            flexShrink: 0,
            boxShadow: isActive ? `0 0 6px ${selectedCourseColor}` : 'none',
          }}
        />
        <span style={{ minWidth: 0, flex: 1 }}>
          <span
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {selectedCourse || 'Study Session'}
          </span>
          {feedback && (
            <span
              role="status"
              style={{
                display: 'block',
                fontSize: '0.72rem',
                color: 'var(--danger)',
                marginTop: '0.1rem',
              }}
            >
              {feedback}
            </span>
          )}
        </span>
      </button>

      <span
        style={{
          fontFamily: "'Outfit', sans-serif",
          fontSize: '1rem',
          fontWeight: 700,
          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '-0.02em',
          flexShrink: 0,
        }}
      >
        {formatTime(displaySeconds)}
      </span>

      <button
        type="button"
        onClick={onToggle}
        title={isActive ? 'Pause' : 'Resume'}
        aria-label={isActive ? 'Pause timer' : 'Resume timer'}
        className="floating-timer-circle-btn"
        style={{
          background: isActive
            ? 'color-mix(in srgb, var(--danger) 14%, transparent)'
            : 'color-mix(in srgb, var(--success) 14%, transparent)',
          color: isActive ? 'var(--danger)' : 'var(--success-text)',
        }}
      >
        {isActive ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
      </button>

      <button
        type="button"
        onClick={onSave}
        disabled={!canSave}
        title={canSave ? 'Save Session' : isActive ? 'Pause first to save' : 'Minimum 1 minute required'}
        aria-label="Save session"
        className="floating-timer-circle-btn"
        style={{
          background: canSave ? 'color-mix(in srgb, var(--success) 14%, transparent)' : 'transparent',
          color: canSave ? 'var(--success-text)' : 'var(--text-secondary)',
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
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [barFeedback, setBarFeedback] = useState('');
  const [theme, setTheme] = useState(() => {
    const t = localStorage.getItem('eureka-theme') || 'light';
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    return t;
  });

  const [guardTarget, setGuardTarget] = useState(null);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [walkthroughStep, setWalkthroughStep] = useState(0);

  const {
    isActive, displaySeconds, selectedCourse, selectedCourseColor,
    startTimer, pauseTimer, saveSession
  } = useTimer();

  const sessionRunning = isActive || displaySeconds > 0;
  const showFloatingBar = sessionRunning && location.pathname !== '/timer';

  // Auto-launch the walkthrough once for new users who haven't seen it yet.
  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid) return;
    if (!hasCompletedWalkthrough(uid)) {
      setWalkthroughStep(0);
      setWalkthroughOpen(true);
    } else {
      setWalkthroughOpen(false);
    }
  }, [currentUser?.uid]);

  const handleFinishWalkthrough = useCallback(() => {
    markWalkthroughCompleted(currentUser?.uid);
    setWalkthroughOpen(false);
  }, [currentUser?.uid]);

  const restartWalkthrough = useCallback(() => {
    setIsSidebarOpen(false);
    setWalkthroughStep(0);
    setWalkthroughOpen(true);
  }, []);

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

  function showBarError(msg) {
    setBarFeedback(msg);
    setTimeout(() => setBarFeedback(''), 4000);
  }

  async function handleBarSave() {
    setBarFeedback('');
    const result = await saveSession();
    if (!result.ok) {
      if (result.reason === 'too_short') showBarError('Minimum 1 min to save.');
      else if (result.reason === 'stale_draft') navigate('/timer');
      else if (result.reason === 'no_course') showBarError('Select a course first.');
      else showBarError('Save failed — retry.');
    }
  }

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, tourId: 'nav-dashboard' },
    { name: 'Courses', path: '/courses', icon: Library, tourId: 'nav-courses' },
    { name: 'Timetable', path: '/timetable', icon: Calendar, tourId: 'nav-timetable' },
    { name: 'Presets', path: '/presets', icon: Share2, tourId: 'nav-presets' },
    { name: 'Weekly Tasks', path: '/tasks', icon: CheckSquare, tourId: 'nav-tasks' },
    { name: 'Study Timer', path: '/timer', icon: Timer, tourId: 'nav-timer' },
    { name: 'Analytics', path: '/analytics', icon: BarChart2, tourId: 'nav-analytics' },
    { name: 'Info', path: '/info', icon: Info, tourId: 'nav-info' },
  ];

  return (
    <div className="app-container">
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
      <header className="mobile-header">
        <div className="flex items-center gap-2">
          <div className="sidebar-logo-icon" aria-hidden="true">
            <EurekaLogo size={30} />
          </div>
          <span className="sidebar-brand-wordmark" style={{ fontSize: '1.25rem' }}>Eureka</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-icon"
            onClick={restartWalkthrough}
            title="Restart App Tour"
            aria-label="Restart app walkthrough"
          >
            <Compass size={18} />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      {/* Mobile Sidebar Overlay */}
      <div
        className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`} aria-label="Main navigation sidebar">
        <div className="sidebar-brand-header">
          <div className="sidebar-brand-link">
            <div className="sidebar-logo-icon" aria-hidden="true">
              <EurekaLogo size={32} />
            </div>
            <span className="sidebar-brand-wordmark">Eureka</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.path === '/'}
              data-tour={item.tourId}
              onClick={(e) => {
                handleNavClick(e, item.path);
                if (!guardTarget) setIsSidebarOpen(false);
              }}
              className={({ isActive }) =>
                `sidebar-nav-item ${isActive ? 'active' : ''}`
              }
            >
              <item.icon size={19} strokeWidth={2} className="sidebar-nav-icon" />
              <span className="sidebar-nav-label">{item.name}</span>
              {item.path === '/timer' && sessionRunning && (
                <span className={`sidebar-timer-badge ${isActive ? 'live' : 'paused'}`}>
                  {isActive ? 'LIVE' : 'PAUSED'}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-account">
          <span className="sidebar-account-label">ACCOUNT</span>
          <span className="sidebar-account-email" title={currentUser?.email || ''}>
            {currentUser?.email || 'user@example.com'}
          </span>

          <button
            type="button"
            onClick={restartWalkthrough}
            data-tour="restart-tour"
            className="sidebar-btn sidebar-tour-btn"
            title="Start or replay the guided app walkthrough"
            aria-label="Restart App Tour"
          >
            <Compass size={15} strokeWidth={2} className="sidebar-btn-icon" />
            <span>App Tour</span>
          </button>

          <div className="sidebar-account-actions">
            <button
              type="button"
              onClick={toggleTheme}
              className="sidebar-btn"
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            >
              {theme === 'light' ? (
                <>
                  <Moon size={15} strokeWidth={2} className="sidebar-btn-icon" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun size={15} strokeWidth={2} className="sidebar-btn-icon" />
                  <span>Light</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="sidebar-btn sidebar-btn-logout"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={15} strokeWidth={2} className="sidebar-btn-icon" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className={`main-content ${showFloatingBar ? 'has-floating-timer' : ''}`}>
        <Outlet context={{ restartWalkthrough }} />
      </main>

      <AppWalkthrough
        open={walkthroughOpen}
        stepIndex={walkthroughStep}
        onStepChange={setWalkthroughStep}
        onFinish={handleFinishWalkthrough}
      />

      {showFloatingBar && (
        <FloatingSessionBar
          displaySeconds={displaySeconds}
          isActive={isActive}
          selectedCourse={selectedCourse}
          selectedCourseColor={selectedCourseColor}
          feedback={barFeedback}
          onToggle={() => (isActive ? pauseTimer() : startTimer())}
          onSave={handleBarSave}
          onGoToTimer={() => navigate('/timer')}
        />
      )}
    </div>
  );
}
