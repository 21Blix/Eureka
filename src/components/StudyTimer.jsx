import React, { useState } from 'react';
import { useTimer } from '../context/TimerContext';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { Play, Pause, RotateCcw, Save, BookOpen, Clock, CheckCircle } from 'lucide-react';

const PRESET_OPTIONS = [
  { label: 'Continuous',  value: 0   },
  { label: '15 Minutes',  value: 15  },
  { label: '30 Minutes',  value: 30  },
  { label: '45 Minutes',  value: 45  },
  { label: '1 Hour',      value: 60  },
  { label: '2 Hours',     value: 120 },
  { label: 'Custom…',     value: -1  },
];

export default function StudyTimer() {
  const { courses: allCourses, loading, error, retry } = usePlanningScreen('timer');
  const courses = React.useMemo(() => allCourses.filter(course => !course.deleting), [allCourses]);
  const courseLabels = React.useMemo(() => {
    const names = new Set();
    const duplicates = new Set();
    for (const { name } of courses) {
      if (names.has(name)) duplicates.add(name);
      names.add(name);
    }
    return courses.map(course => duplicates.has(course.name) ? course.name + ' · ' + course.id : course.name);
  }, [courses]);
  const {
    isActive, displaySeconds, selectedCourse, selectedCourseId, selectedCourseColor, goalMinutes,
    hasUnsavedSession, draftIssue, canConfigure,
    startTimer, pauseTimer, resetTimer, saveSession, setCourse, setGoalMinutes
  } = useTimer();

  const [saved, setSaved] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customMins, setCustomMins] = useState('');

  // Auto-select first course once courses load
  React.useEffect(() => {
    if (!loading && !error && !hasUnsavedSession && !selectedCourseId && courses.length) {
      setCourse(courses[0]);
    }
  }, [courses, loading, error, hasUnsavedSession, selectedCourseId, setCourse]);

  // ── Handlers ────────────────────────────────────────────────────────────

  function handleCourseChange(e) {
    setCourse(courses.find(course => course.id === e.target.value));
  }

  function handleGoalSelectChange(e) {
    const val = parseInt(e.target.value);
    if (val === -1) {
      setShowCustomInput(true);
      setCustomMins('');
      // keep goalMinutes as current until they type a value
    } else {
      setShowCustomInput(false);
      setCustomMins('');
      setGoalMinutes(val);
    }
  }

  function handleCustomMinsChange(e) {
    const numeric = e.target.value.replace(/[^0-9]/g, '');
    setCustomMins(numeric);
    const parsed = parseInt(numeric);
    if (parsed > 0) setGoalMinutes(parsed);
  }

  function handleToggle() {
    setSaved(false);
    if (isActive) pauseTimer();
    else startTimer();
  }

  function handleReset() {
    if (!hasUnsavedSession) return;
    const confirmed = window.confirm('Are you sure you want to restart the timer? Your unsaved progress will be lost.');
    if (!confirmed) return;
    setSaved(false);
    resetTimer();
    setShowCustomInput(false);
    setCustomMins('');
  }

  async function handleSave() {
    const result = await saveSession();
    if (!result.ok) {
      if (result.reason === 'too_short') alert('Session is too short to save (minimum 1 minute).');
      else if (result.reason === 'no_course') alert('Please select a course first.');
      else if (result.reason === 'stale_draft') alert('This timer belongs to an unavailable course or semester. Discard the draft to start again.');
      else if (result.reason === 'draft_changed') alert('Another tab changed this timer. Review the current session before saving.');
      else alert('Failed to save session. Please try again.');
      return;
    }
    setSaved(true);
    setShowCustomInput(false);
    setCustomMins('');
    setTimeout(() => setSaved(false), 3000);
  }

  // ── Formatting ──────────────────────────────────────────────────────────

  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  // ── Progress ring ───────────────────────────────────────────────────────

  const goalSeconds = goalMinutes > 0 ? goalMinutes * 60 : 0;
  const progress = goalSeconds > 0
    ? Math.min((displaySeconds / goalSeconds) * 100, 100)
    : Math.min((displaySeconds / 3600) * 100, 100); // fill over 1h for continuous

  const r = 110;
  const circumference = 2 * Math.PI * r;

  // ── Subtext ─────────────────────────────────────────────────────────────

  function getSubtext() {
    if (isActive) return 'Focusing';
    if (displaySeconds > 0) {
      if (goalMinutes > 0) {
        const pct = Math.round((displaySeconds / goalSeconds) * 100);
        return `Paused · ${pct}% of ${goalMinutes}m goal`;
      }
      return 'Paused';
    }
    return 'Ready to focus';
  }

  // The value shown in the dropdown
  const dropdownValue = showCustomInput ? -1 : goalMinutes;

  const canSave = displaySeconds >= 60 && !isActive && !!selectedCourseId && !draftIssue;

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '2rem' }}
    >

      {error && <PlanningError retry={retry} />}
      {draftIssue && <div role="alert" className="card" style={{ maxWidth: 480, marginBottom: '1rem' }}>
        <p>{draftIssue}</p>
        <button onClick={handleReset}>Discard draft</button>
      </div>}
      {!draftIssue && hasUnsavedSession && !selectedCourseId && !loading && (
        <p role="status">Choose the course for this session before saving.</p>
      )}
      {/* ── Config Card (hidden while active) ── */}
      {!isActive && (
        <div className="animate-fade-in" style={{ width: '100%', maxWidth: 480, marginBottom: '2.5rem' }}>
          <div
            className="card shadow-premium"
            style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', borderRadius: 16 }}
          >
            {/* Course selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <BookOpen size={20} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              {courses.length === 0 ? (
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                  {loading ? 'Loading courses…' : error ? 'Course list unavailable.' : 'No courses found — add courses first.'}
                </span>
              ) : (
                <select
                  aria-label="Study course"
                  value={selectedCourseId}
                  disabled={!!draftIssue}
                  onChange={handleCourseChange}
                  style={{
                    flex: 1, border: 'none', background: 'transparent',
                    padding: 0, fontWeight: 700, fontSize: '1.05rem',
                    color: 'var(--text-primary)',
                    cursor: 'pointer', outline: 'none',
                    fontFamily: "'Inter', sans-serif", letterSpacing: '-0.01em'
                  }}
                >
                  {!selectedCourseId && <option value="">Select a course</option>}
                  {courses.map((c, index) => (
                    <option key={c.id} value={c.id}>{courseLabels[index]}</option>
                  ))}
                </select>
              )}
              {selectedCourse && (
                <div style={{
                  width: 14, height: 14, borderRadius: '50%',
                  backgroundColor: selectedCourseColor, flexShrink: 0,
                  boxShadow: `0 0 10px ${selectedCourseColor}60`
                }} />
              )}
            </div>

            {/* Divider */}
            <div style={{ height: '1px', background: 'var(--bg-tertiary)' }} />

            {/* Goal selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <Clock size={20} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 180, flexWrap: 'wrap' }}>
                <select
                  aria-label="Session goal"
                  disabled={!canConfigure}
                  value={dropdownValue}
                  onChange={handleGoalSelectChange}
                  style={{
                    flex: 1, border: 'none', background: 'transparent',
                    padding: 0, fontWeight: 700, fontSize: '1.05rem',
                    color: 'var(--text-primary)',
                    cursor: 'pointer', outline: 'none',
                    fontFamily: "'Inter', sans-serif", letterSpacing: '-0.01em'
                  }}
                >
                  {PRESET_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>

                {showCustomInput && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Mins"
                      value={customMins}
                      onChange={handleCustomMinsChange}
                      autoFocus
                      style={{
                        width: 72,
                        padding: '0.4rem 0.65rem',
                        border: '1px solid var(--bg-tertiary)',
                        borderRadius: 8,
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                        fontFamily: "'Inter', sans-serif"
                      }}
                    />
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600 }}>min</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Progress Ring ── */}
      <div
        className="hover-lift"
        style={{ position: 'relative', width: 300, height: 300, marginBottom: '3rem' }}
      >
        <svg width="300" height="300" viewBox="0 0 300 300" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="150" cy="150" r={r} fill="none" stroke="var(--bg-tertiary)" strokeWidth="10" />
          <circle
            cx="150" cy="150" r={r}
            fill="none"
            stroke={isActive ? selectedCourseColor : 'var(--accent-primary)'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - (progress / 100) * circumference}
            style={{ transition: 'stroke-dashoffset 0.5s linear, stroke 0.3s ease' }}
          />
        </svg>

        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
        }}>
          {saved ? (
            <>
              <CheckCircle size={48} style={{ color: 'var(--success)' }} />
              <span style={{ fontSize: '1rem', color: 'var(--success)', fontWeight: 700 }}>Session Saved!</span>
            </>
          ) : (
            <>
              <span style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: '4rem', fontWeight: 700,
                letterSpacing: '-0.06em', color: 'var(--text-primary)',
                fontVariantNumeric: 'tabular-nums', lineHeight: 1
              }}>
                {formatTime(displaySeconds)}
              </span>
              <span style={{
                fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500,
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                background: 'var(--bg-secondary)', padding: '0.2rem 0.75rem',
                borderRadius: 999, border: '1px solid var(--bg-tertiary)'
              }}>
                <Clock size={14} />
                {getSubtext()}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── Controls ── */}
      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', marginBottom: '1.5rem' }}>

        {/* Reset */}
        <button
          onClick={handleReset}
          title="Restart Timer"
          style={{
            padding: '0.75rem', borderRadius: '50%', width: 56, height: 56,
            border: '1px solid var(--bg-tertiary)',
            background: 'var(--bg-secondary)',
            color: 'var(--text-secondary)',
            cursor: !hasUnsavedSession ? 'not-allowed' : 'pointer',
            opacity: !hasUnsavedSession ? 0.4 : 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s',
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
          }}
        >
          <RotateCcw size={22} />
        </button>

        {/* Play / Pause */}
        <button
          onClick={handleToggle}
          disabled={!isActive && !canConfigure}
          title={isActive ? 'Pause' : 'Start'}
          style={{
            width: 80, height: 80, borderRadius: '50%', padding: 0, border: 'none',
            backgroundColor: isActive ? 'var(--danger)' : 'var(--text-primary)',
            color: isActive ? 'white' : 'var(--bg-primary)',
            boxShadow: isActive
              ? '0 0 0 10px rgba(239,68,68,0.15)'
              : '0 8px 24px rgba(0,0,0,0.2)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        >
          {isActive ? <Pause size={32} /> : <Play size={32} style={{ marginLeft: 4 }} />}
        </button>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={!canSave}
          title={canSave ? 'Save Session' : isActive ? 'Pause first to save' : 'Minimum 1 minute required'}
          style={{
            padding: '0.75rem', borderRadius: '50%', width: 56, height: 56,
            border: `1px solid ${canSave ? 'rgba(34,197,94,0.4)' : 'var(--bg-tertiary)'}`,
            background: canSave ? 'rgba(34,197,94,0.08)' : 'transparent',
            color: canSave ? 'var(--success)' : 'var(--text-secondary)',
            cursor: canSave ? 'pointer' : 'not-allowed',
            opacity: canSave ? 1 : 0.4,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s ease'
          }}
        >
          <Save size={20} />
        </button>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.6 }}>
        Timer keeps running if you switch pages or open another tab.
        <br />Minimum 1 minute required to save.
      </p>
    </div>
  );
}
