import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTimer } from '../context/TimerContext';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { Play, Pause, RotateCcw, Save, BookOpen, Clock, CheckCircle } from 'lucide-react';
import PageHeader from './PageHeader';
import ConfirmModal from './ConfirmModal';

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
    startTimer, pauseTimer, resetTimer, saveSession, setCourse, setGoalMinutes,
  } = useTimer();

  const [saved, setSaved] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customMins, setCustomMins] = useState('');
  const [statusError, setStatusError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Auto-select first course once courses load
  React.useEffect(() => {
    if (!loading && !error && !hasUnsavedSession && !selectedCourseId && courses.length) {
      setCourse(courses[0]);
    }
  }, [courses, loading, error, hasUnsavedSession, selectedCourseId, setCourse]);

  function handleCourseChange(e) {
    setStatusError('');
    setCourse(courses.find(course => course.id === e.target.value));
  }

  function handleGoalSelectChange(e) {
    const val = parseInt(e.target.value, 10);
    if (val === -1) {
      setShowCustomInput(true);
      setCustomMins('');
    } else {
      setShowCustomInput(false);
      setCustomMins('');
      setGoalMinutes(val);
    }
  }

  function handleCustomMinsChange(e) {
    const numeric = e.target.value.replace(/[^0-9]/g, '');
    setCustomMins(numeric);
    const parsed = parseInt(numeric, 10);
    if (parsed > 0) setGoalMinutes(parsed);
  }

  function handleToggle() {
    setSaved(false);
    setStatusError('');
    if (isActive) pauseTimer();
    else startTimer();
  }

  function confirmReset() {
    setConfirmResetOpen(false);
    setSaved(false);
    setStatusError('');
    resetTimer();
    setShowCustomInput(false);
    setCustomMins('');
  }

  async function handleSave() {
    setStatusError('');
    const result = await saveSession();
    if (!result.ok) {
      if (result.reason === 'too_short') setStatusError('Session is too short to save (minimum 1 minute).');
      else if (result.reason === 'no_course') setStatusError('Please select a course first.');
      else if (result.reason === 'stale_draft') setStatusError('This timer belongs to an unavailable course or semester. Discard the draft to start again.');
      else if (result.reason === 'draft_changed') setStatusError('Another tab changed this timer. Review the current session before saving.');
      else setStatusError('Failed to save session. Please try again.');
      return;
    }
    setSaved(true);
    setShowCustomInput(false);
    setCustomMins('');
    setTimeout(() => setSaved(false), 3000);
  }

  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const goalSeconds = goalMinutes > 0 ? goalMinutes * 60 : 0;
  const progress = goalSeconds > 0
    ? Math.min((displaySeconds / goalSeconds) * 100, 100)
    : Math.min((displaySeconds / 3600) * 100, 100);

  const r = 104;
  const circumference = 2 * Math.PI * r;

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

  const dropdownValue = showCustomInput ? -1 : goalMinutes;
  const canSave = displaySeconds >= 60 && !isActive && !!selectedCourseId && !draftIssue;

  return (
    <div className="animate-fade-in page-shell">
      <PageHeader
        title="Study Timer"
        subtitle="Stay focused on one subject and log your study sessions"
      />

      {error && <PlanningError retry={retry} />}

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: 520, margin: '0 auto' }}>
        {draftIssue && (
          <div role="alert" className="status-banner status-banner-error w-full">
            <span>{draftIssue}</span>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmResetOpen(true)}>
              Discard draft
            </button>
          </div>
        )}

        {statusError && (
          <div role="alert" className="status-banner status-banner-error w-full">
            <span>{statusError}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatusError('')}>
              Dismiss
            </button>
          </div>
        )}

        {!draftIssue && hasUnsavedSession && !selectedCourseId && !loading && (
          <div role="status" className="status-banner status-banner-warning w-full">
            <span>Choose the course for this session before saving.</span>
          </div>
        )}

        {/* ── Config Card (or compact active session banner when running) ── */}
        <div className="w-full" style={{ marginBottom: '1.75rem' }}>
          {isActive ? (
            <div
              className="card"
              style={{
                padding: '0.9rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                borderColor: `color-mix(in srgb, ${selectedCourseColor} 40%, var(--bg-tertiary))`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                <span
                  className="pulse-dot"
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: selectedCourseColor,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedCourse}
                </span>
              </div>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Clock size={14} />
                {goalMinutes > 0 ? `${goalMinutes}m goal` : 'Continuous'}
              </span>
            </div>
          ) : (
            <div className="card" style={{ padding: '1.2rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {/* Course selector */}
              {courses.length === 0 && !loading && !error ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    <BookOpen size={18} />
                    <span>Add a course before starting a study session.</span>
                  </div>
                  <Link to="/courses" className="btn btn-primary btn-sm">
                    Create your first course
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.85rem' }}>
                  <div>
                    <label htmlFor="timer-course" className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <BookOpen size={13} /> Course
                      {selectedCourse && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: selectedCourseColor,
                            marginLeft: 'auto',
                          }}
                        />
                      )}
                    </label>
                    <select
                      id="timer-course"
                      aria-label="Study course"
                      className="form-select"
                      value={selectedCourseId}
                      disabled={!!draftIssue || loading || courses.length === 0}
                      onChange={handleCourseChange}
                      style={{ padding: '0.6rem 0.8rem', fontWeight: 600 }}
                    >
                      {loading ? (
                        <option value="">Loading courses…</option>
                      ) : (
                        <>
                          {!selectedCourseId && <option value="">Select a course</option>}
                          {courses.map((c, index) => (
                            <option key={c.id} value={c.id}>{courseLabels[index]}</option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="timer-goal" className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Clock size={13} /> Session goal
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <select
                        id="timer-goal"
                        aria-label="Session goal"
                        className="form-select"
                        disabled={!canConfigure}
                        value={dropdownValue}
                        onChange={handleGoalSelectChange}
                        style={{ padding: '0.6rem 0.8rem', fontWeight: 600 }}
                      >
                        {PRESET_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>

                      {showCustomInput && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Custom goal minutes"
                            placeholder="Mins"
                            className="form-input"
                            value={customMins}
                            onChange={handleCustomMinsChange}
                            autoFocus
                            style={{ width: 66, padding: '0.58rem 0.55rem', fontWeight: 600 }}
                          />
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>m</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Progress Ring (no hover-lift on static SVG) ── */}
        <div style={{ position: 'relative', width: 264, height: 264, marginBottom: '1.75rem' }}>
          <svg width="264" height="264" viewBox="0 0 264 264" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx="132" cy="132" r={r} fill="none" stroke="var(--bg-tertiary)" strokeWidth="10" />
            <circle
              cx="132" cy="132" r={r}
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
            alignItems: 'center', justifyContent: 'center', gap: '0.45rem',
          }}>
            {saved ? (
              <>
                <CheckCircle size={44} style={{ color: 'var(--success-text)' }} />
                <span style={{ fontSize: '0.96rem', color: 'var(--success-text)', fontWeight: 700 }}>Session Saved!</span>
              </>
            ) : (
              <>
                <span style={{
                  fontFamily: "'Outfit', sans-serif",
                  fontSize: '3.5rem', fontWeight: 700,
                  letterSpacing: '-0.05em', color: 'var(--text-primary)',
                  fontVariantNumeric: 'tabular-nums', lineHeight: 1,
                }}>
                  {formatTime(displaySeconds)}
                </span>
                <span style={{
                  fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600,
                  display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                  background: 'var(--bg-secondary)', padding: '0.2rem 0.7rem',
                  borderRadius: 999, border: '1px solid var(--bg-tertiary)',
                }}>
                  <Clock size={13} />
                  {getSubtext()}
                </span>
              </>
            )}
          </div>
        </div>

        {/* ── Controls ── */}
        <div style={{ display: 'flex', gap: '1.2rem', alignItems: 'center', marginBottom: '1.25rem' }}>
          {/* Reset */}
          <button
            type="button"
            className="btn-icon"
            onClick={() => hasUnsavedSession && setConfirmResetOpen(true)}
            disabled={!hasUnsavedSession}
            title="Restart Timer"
            aria-label="Restart timer"
            style={{
              width: 54, height: 54, borderRadius: '50%',
              border: '1px solid var(--bg-tertiary)',
              background: 'var(--bg-secondary)',
              color: hasUnsavedSession ? 'var(--text-primary)' : 'var(--text-secondary)',
              opacity: hasUnsavedSession ? 1 : 0.6,
              cursor: hasUnsavedSession ? 'pointer' : 'not-allowed',
            }}
          >
            <RotateCcw size={20} />
          </button>

          {/* Play / Pause */}
          <button
            type="button"
            className="btn"
            onClick={handleToggle}
            disabled={!isActive && !canConfigure}
            title={isActive ? 'Pause' : canConfigure ? 'Start' : 'Select a course to start'}
            aria-label={isActive ? 'Pause timer' : 'Start timer'}
            style={{
              width: 76, height: 76, borderRadius: '50%', padding: 0, border: 'none',
              backgroundColor: isActive ? 'var(--danger)' : 'var(--text-primary)',
              color: isActive ? '#ffffff' : 'var(--bg-primary)',
              boxShadow: isActive
                ? '0 0 0 10px color-mix(in srgb, var(--danger) 18%, transparent)'
                : '0 8px 24px rgba(0,0,0,0.18)',
            }}
          >
            {isActive ? <Pause size={30} /> : <Play size={30} style={{ marginLeft: 3 }} />}
          </button>

          {/* Save */}
          <button
            type="button"
            className="btn-icon"
            onClick={handleSave}
            disabled={!canSave}
            title={canSave ? 'Save Session' : isActive ? 'Pause first to save' : 'Minimum 1 minute required'}
            aria-label="Save session"
            style={{
              width: 54, height: 54, borderRadius: '50%',
              border: `1px solid ${canSave ? 'color-mix(in srgb, var(--success) 45%, transparent)' : 'var(--bg-tertiary)'}`,
              background: canSave ? 'color-mix(in srgb, var(--success) 12%, var(--bg-secondary))' : 'var(--bg-secondary)',
              color: canSave ? 'var(--success-text)' : 'var(--text-secondary)',
              opacity: canSave ? 1 : 0.6,
              cursor: canSave ? 'pointer' : 'not-allowed',
            }}
          >
            <Save size={20} />
          </button>
        </div>

        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.55 }}>
          Timer keeps running if you switch pages or open another tab.
          <br />Minimum 1 minute required to save.
        </p>
      </div>

      <ConfirmModal
        open={confirmResetOpen}
        title={draftIssue ? 'Discard timer draft?' : 'Restart timer?'}
        message={
          draftIssue
            ? 'This will discard the unavailable timer draft so you can start a fresh session.'
            : 'Your unsaved study progress will be lost. Are you sure you want to reset?'
        }
        confirmLabel={draftIssue ? 'Discard Draft' : 'Restart Timer'}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={confirmReset}
      />
    </div>
  );
}
