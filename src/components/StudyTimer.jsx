import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { Play, Pause, RotateCcw, Save, BookOpen, Clock, CheckCircle } from 'lucide-react';

export default function StudyTimer() {
  const { currentUser } = useAuth();

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedCourseColor, setSelectedCourseColor] = useState('#EF0107');

  const [isActive, setIsActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchCourses();
  }, [currentUser]);

  useEffect(() => {
    let interval = null;
    if (isActive) {
      interval = setInterval(() => {
        setSeconds(s => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive]);

  async function fetchCourses() {
    try {
      // Load from the 'courses' collection (not timetable)
      const q = query(collection(db, 'courses'), where('userId', '==', currentUser.uid));
      const snap = await getDocs(q);
      const loaded = [];
      snap.forEach(doc => loaded.push({ id: doc.id, ...doc.data() }));
      loaded.sort((a, b) => a.name.localeCompare(b.name));
      setCourses(loaded);
      if (loaded.length > 0) {
        setSelectedCourse(loaded[0].name);
        setSelectedCourseColor(loaded[0].color || '#EF0107');
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
    }
  }

  function handleCourseChange(e) {
    const name = e.target.value;
    setSelectedCourse(name);
    const course = courses.find(c => c.name === name);
    setSelectedCourseColor(course?.color || '#EF0107');
  }

  function toggleTimer() {
    setSaved(false);
    setIsActive(prev => !prev);
  }

  function resetTimer() {
    setSeconds(0);
    setIsActive(false);
    setSaved(false);
  }

  async function saveSession() {
    if (seconds < 60) {
      alert('Session is too short to save (minimum 1 minute).');
      return;
    }
    if (!selectedCourse) {
      alert('Please select a course to tag this session.');
      return;
    }
    try {
      setIsActive(false);
      await addDoc(collection(db, 'study_sessions'), {
        userId: currentUser.uid,
        courseName: selectedCourse,
        durationSeconds: seconds,
        date: new Date().toISOString(),
        createdAt: Timestamp.now()
      });
      setSaved(true);
      setSeconds(0);
    } catch (error) {
      console.error('Error saving session:', error);
      alert('Failed to save session.');
    }
  }

  function formatTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  const progress = Math.min((seconds / 3600) * 100, 100); // max 1 hour ring fill
  const circumference = 2 * Math.PI * 110; // r=110

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '2rem' }}>

      {/* Course Selector */}
      <div style={{ width: '100%', maxWidth: '480px', marginBottom: '2rem' }}>
        <div className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <BookOpen size={20} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          {courses.length === 0 ? (
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No courses found — add courses first.</span>
          ) : (
            <select
              className="form-select"
              value={selectedCourse}
              onChange={handleCourseChange}
              disabled={isActive}
              style={{ margin: 0, border: 'none', background: 'transparent', padding: '0', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)', cursor: isActive ? 'not-allowed' : 'pointer', flex: 1 }}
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
      </div>

      {/* Timer Ring */}
      <div style={{ position: 'relative', width: 280, height: 280, marginBottom: '2.5rem' }}>
        <svg width="280" height="280" viewBox="0 0 280 280" style={{ transform: 'rotate(-90deg)' }}>
          {/* Background track */}
          <circle
            cx="140" cy="140" r="110"
            fill="none"
            stroke="var(--bg-tertiary)"
            strokeWidth="8"
          />
          {/* Progress arc */}
          <circle
            cx="140" cy="140" r="110"
            fill="none"
            stroke={isActive ? selectedCourseColor : 'var(--accent-primary)'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - (progress / 100) * circumference}
            style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s ease' }}
          />
        </svg>
        {/* Center display */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          gap: '0.25rem'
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
                fontSize: '3.5rem',
                fontWeight: 700,
                letterSpacing: '-0.05em',
                color: 'var(--text-primary)',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1
              }}>
                {formatTime(seconds)}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Clock size={12} />
                {isActive ? 'Focusing...' : seconds > 0 ? 'Paused' : 'Ready to focus'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
        <button
          onClick={resetTimer}
          className="btn btn-secondary"
          title="Reset"
          style={{ padding: '0.75rem', borderRadius: '50%', width: 48, height: 48 }}
        >
          <RotateCcw size={18} />
        </button>

        <button
          onClick={toggleTimer}
          className="btn btn-primary"
          style={{
            width: 72, height: 72, borderRadius: '50%',
            padding: 0, fontSize: '1rem',
            backgroundColor: isActive ? 'var(--danger)' : 'var(--text-primary)',
            color: isActive ? 'white' : 'var(--bg-primary)',
            boxShadow: isActive
              ? '0 0 0 8px rgba(239,68,68,0.15)'
              : '0 4px 20px rgba(0,0,0,0.2)',
            transition: 'all 0.2s ease'
          }}
        >
          {isActive ? <Pause size={28} /> : <Play size={28} style={{ marginLeft: 3 }} />}
        </button>

        <button
          onClick={saveSession}
          className="btn btn-secondary"
          disabled={seconds < 60 || isActive}
          title="Save Session"
          style={{
            padding: '0.75rem', borderRadius: '50%', width: 48, height: 48,
            color: seconds >= 60 && !isActive ? 'var(--success)' : undefined,
            borderColor: seconds >= 60 && !isActive ? 'rgba(34,197,94,0.3)' : undefined,
            backgroundColor: seconds >= 60 && !isActive ? 'rgba(34,197,94,0.08)' : undefined,
          }}
        >
          <Save size={18} />
        </button>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        Minimum 1 minute required to save · Sessions appear in Analytics
      </p>
    </div>
  );
}
