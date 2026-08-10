import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTimer } from '../context/TimerContext';
import { useData } from '../context/DataContext';
import { Play, Pause, RotateCcw, Save, BookOpen, Clock, CheckCircle } from 'lucide-react';

export default function StudyTimer() {
  const { currentUser } = useAuth();
  const { courses } = useData();
  const {
    isActive, displaySeconds, selectedCourse, selectedCourseColor, goalMinutes,
    startTimer, pauseTimer, resetTimer, saveSession, setCourse, setGoalMinutes
  } = useTimer();

  const [saved, setSaved] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(goalMinutes !== 0 && goalMinutes !== 15 && goalMinutes !== 30 && goalMinutes !== 45 && goalMinutes !== 60 && goalMinutes !== 120);
  const [customMins, setCustomMins] = useState(showCustomInput ? String(goalMinutes) : '');

  useEffect(() => {
    // Only set default course if none is currently selected and courses are loaded
    if (!selectedCourse && courses.length > 0) {
      setCourse(courses[0].name, courses[0].color || '#EF0107');
    }
  }, [courses, selectedCourse, setCourse]);

  function handleCourseChange(e) {
    const name = e.target.value;
    const course = courses.find(c => c.name === name);
    setCourse(name, course?.color || '#EF0107');
  }

  const handleGoalSelectChange = (e) => {
    const val = parseInt(e.target.value);
    if (val === -1) {
      setShowCustomInput(true);
      setGoalMinutes(0);
      setCustomMins('');
    } else {
      setShowCustomInput(false);
      setGoalMinutes(val);
    }
  };

  const handleCustomMinsChange = (e) => {
    const val = e.target.value;
    // Strip non-numbers
    const numeric = val.replace(/[^0-9]/g, '');
    setCustomMins(numeric);
    const parsed = parseInt(numeric);
    setGoalMinutes(parsed > 0 ? parsed : 0);
  };

  function handleToggle() {
    setSaved(false);
    if (isActive) {
      pauseTimer();
    } else {
      startTimer();
    }
  }

  function handleReset() {
    setSaved(false);
    resetTimer();
    setShowCustomInput(false);
    setCustomMins('');
  }

  async function handleSave() {
    const result = await saveSession(currentUser.uid);
    if (!result.ok) {
      if (result.reason === 'too_short') alert('Session is too short to save (minimum 1 minute).');
      else if (result.reason === 'no_course') alert('Please select a course first.');
      else alert('Failed to save session. Please try again.');
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  const goalSeconds = goalMinutes * 60;
  const progress = goalSeconds > 0
    ? Math.min((displaySeconds / goalSeconds) * 100, 100)
    : Math.min((displaySeconds / 3600) * 100, 100);

  const r = 110;
  const circumference = 2 * Math.PI * r;

  const getSubtext = () => {
    const status = isActive ? 'Focusing' : displaySeconds > 0 ? 'Paused' : 'Ready to focus';
    if (goalMinutes > 0) {
      const pct = Math.round((displaySeconds / goalSeconds) * 100);
      return `${status} · ${pct}% of ${goalMinutes}m goal`;
    }
    return `${status} · continuous`;
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '2rem' }}>

      {/* Configuration Card: Course & Goal Selectors */}
      <div style={{ width: '100%', maxWidth: 480, marginBottom: '2.5rem' }}>
        <div className="card shadow-sm" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          {/* Course Selector Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <BookOpen size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            {courses.length === 0 ? (
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                No courses found — add courses first.
              </span>
            ) : (
              <select
                value={selectedCourse}
                onChange={handleCourseChange}
                disabled={isActive}
                style={{
                  flex: 1, border: 'none', background: 'transparent',
                  padding: 0, fontWeight: 600, fontSize: '0.95rem',
                  color: 'var(--text-primary)',
                  cursor: isActive ? 'not-allowed' : 'pointer',
                  outline: 'none', fontFamily: "'Inter', sans-serif"
                }}
              >
                {courses.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            )}
            {selectedCourse && (
              <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: selectedCourseColor, flexShrink: 0 }} />
            )}
          </div>

          {/* Divider */}
          <div style={{ height: '1px', background: 'var(--bg-tertiary)' }} />

          {/* Goal Selector Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <Clock size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 180 }}>
              <select
                value={showCustomInput ? -1 : goalMinutes}
                onChange={handleGoalSelectChange}
                disabled={isActive}
                style={{
                  flex: 1, border: 'none', background: 'transparent',
                  padding: 0, fontWeight: 600, fontSize: '0.95rem',
                  color: 'var(--text-primary)',
                  cursor: isActive ? 'not-allowed' : 'pointer',
                  outline: 'none', fontFamily: "'Inter', sans-serif"
                }}
              >
                <option value={0}>No Goal (Continuous)</option>
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
                <option value={60}>1 Hour</option>
                <option value={120}>2 Hours</option>
                <option value={-1}>Custom Goal...</option>
              </select>
              
              {showCustomInput && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Mins"
                    value={customMins}
                    onChange={handleCustomMinsChange}
                    disabled={isActive}
                    style={{
                      width: 65,
                      padding: '0.25rem 0.5rem',
                      border: '1px solid var(--bg-tertiary)',
                      borderRadius: 6,
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      fontFamily: "'Inter', sans-serif"
                    }}
                  />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>min</span>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Timer Ring */}
      <div style={{ position: 'relative', width: 280, height: 280, marginBottom: '2.5rem' }}>
        <svg width="280" height="280" viewBox="0 0 280 280" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="140" cy="140" r={r} fill="none" stroke="var(--bg-tertiary)" strokeWidth="8" />
          <circle
            cx="140" cy="140" r={r}
            fill="none"
            stroke={isActive ? selectedCourseColor : 'var(--accent-primary)'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - (progress / 100) * circumference}
            style={{ transition: 'stroke-dashoffset 0.5s linear, stroke 0.3s ease' }}
          />
        </svg>

        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '0.25rem'
        }}>
          {saved ? (
            <>
              <CheckCircle size={40} style={{ color: 'var(--success)' }} />
              <span style={{ fontSize: '0.9rem', color: 'var(--success)', fontWeight: 600 }}>Session Saved!</span>
            </>
          ) : (
            <>
              <span style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: '3.5rem', fontWeight: 700,
                letterSpacing: '-0.05em', color: 'var(--text-primary)',
                fontVariantNumeric: 'tabular-nums', lineHeight: 1
              }}>
                {formatTime(displaySeconds)}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Clock size={12} />
                {getSubtext()}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
        <button
          onClick={handleReset}
          className="btn btn-secondary"
          title="Reset"
          style={{ padding: '0.75rem', borderRadius: '50%', width: 48, height: 48 }}
        >
          <RotateCcw size={18} />
        </button>

        <button
          onClick={handleToggle}
          className="btn btn-primary"
          style={{
            width: 72, height: 72, borderRadius: '50%', padding: 0,
            backgroundColor: isActive ? 'var(--danger)' : 'var(--text-primary)',
            color: isActive ? 'white' : 'var(--bg-primary)',
            boxShadow: isActive ? '0 0 0 8px rgba(239,68,68,0.15)' : '0 4px 20px rgba(0,0,0,0.2)',
            transition: 'all 0.2s ease'
          }}
        >
          {isActive ? <Pause size={28} /> : <Play size={28} style={{ marginLeft: 3 }} />}
        </button>

        <button
          onClick={handleSave}
          disabled={displaySeconds < 60 || isActive}
          title="Save Session"
          style={{
            padding: '0.75rem', borderRadius: '50%', width: 48, height: 48,
            border: `1px solid ${displaySeconds >= 60 && !isActive ? 'rgba(34,197,94,0.35)' : 'var(--bg-tertiary)'}`,
            background: displaySeconds >= 60 && !isActive ? 'rgba(34,197,94,0.08)' : 'transparent',
            color: displaySeconds >= 60 && !isActive ? 'var(--success)' : 'var(--text-secondary)',
            cursor: displaySeconds >= 60 && !isActive ? 'pointer' : 'not-allowed',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s ease'
          }}
        >
          <Save size={18} />
        </button>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
        Timer keeps running if you switch pages or open another tab.
        <br />Minimum 1 minute required to save.
      </p>
    </div>
  );
}
