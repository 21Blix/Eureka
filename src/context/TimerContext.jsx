import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';

const TimerContext = createContext(null);

const LS_KEY = 'eureka-timer-state';

function newSessionId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

function loadFromStorage(key) {
  if (!key) return null;
  try {
    return JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(LS_KEY));
  } catch {
    return null;
  }
}

export function TimerProvider({ children }) {
  const { currentUser } = useAuth();
  const storageKey = currentUser ? LS_KEY + ':' + currentUser.uid : null;
  const [saved] = useState(() => loadFromStorage(storageKey));
  const [sessionId, setSessionId] = useState(() => saved?.sessionId ?? newSessionId());
  const saving = useRef(null);
  const { addStudySession } = useData();

  // accumulatedSeconds = total seconds before current run segment
  const [accumulatedSeconds, setAccumulatedSeconds] = useState(saved?.accumulatedSeconds ?? 0);
  // startTimestamp = Date.now() ms when timer last started; null when paused
  const [startTimestamp, setStartTimestamp] = useState(saved?.startTimestamp ?? null);
  const [selectedCourse, setSelectedCourse] = useState(saved?.selectedCourse ?? '');
  const [selectedCourseColor, setSelectedCourseColor] = useState(saved?.selectedCourseColor ?? '#EF0107');
  const [goalMinutes, setGoalMinutes] = useState(saved?.goalMinutes ?? 0);
  // displaySeconds forces re-render every second
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const tickRef = useRef(null);

  const isActive = startTimestamp !== null;

  // ── Derived elapsed time (accurate even when tab was in background) ──────
  const getElapsed = useCallback(() => {
    if (startTimestamp !== null) {
      return accumulatedSeconds + Math.floor((Date.now() - startTimestamp) / 1000);
    }
    return accumulatedSeconds;
  }, [accumulatedSeconds, startTimestamp]);

  // ── Tick: only updates display, not the source of truth ─────────────────
  useEffect(() => {
    if (isActive) {
      tickRef.current = setInterval(() => {
        setDisplaySeconds(getElapsed());
      }, 500); // 500ms for snappier display
    } else {
      clearInterval(tickRef.current);
      setDisplaySeconds(accumulatedSeconds);
    }
    return () => clearInterval(tickRef.current);
  }, [isActive, getElapsed, accumulatedSeconds]);

  // ── Recalculate on tab focus (catches throttled background tabs) ─────────
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible' && isActive) {
        setDisplaySeconds(getElapsed());
      }
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [isActive, getElapsed]);

  // ── Persist to localStorage whenever relevant state changes ──────────────
  useEffect(() => {
    if (!storageKey) return;
    try {
      if (accumulatedSeconds > 0 || isActive || goalMinutes !== 0) {
        const draft = { sessionId, accumulatedSeconds, startTimestamp, selectedCourse, selectedCourseColor, goalMinutes };
        localStorage.setItem(storageKey, JSON.stringify(draft));
        if (saved && !saved.sessionId) localStorage.removeItem(LS_KEY);
      } else {
        const stored = JSON.parse(localStorage.getItem(storageKey));
        if (stored?.sessionId === sessionId) localStorage.removeItem(storageKey);
      }
    } catch { /* Timer remains available in memory when storage is unavailable. */ }
  }, [storageKey, sessionId, saved, accumulatedSeconds, isActive, startTimestamp, selectedCourse, selectedCourseColor, goalMinutes]);

  // ── beforeunload warning ──────────────────────────────────────────────────
  useEffect(() => {
    function onBeforeUnload(e) {
      if (isActive || accumulatedSeconds > 0) {
        e.preventDefault();
        e.returnValue = 'You have an active study session. Are you sure you want to leave?';
        return e.returnValue;
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isActive, accumulatedSeconds]);

  // ── Controls ──────────────────────────────────────────────────────────────
  function startTimer() {
    if (!saving.current) setStartTimestamp(Date.now());
  }

  // Set goal in minutes
  function handleSetGoal(mins) {
    setGoalMinutes(mins);
  }

  function pauseTimer() {
    if (startTimestamp !== null) {
      const elapsed = Math.floor((Date.now() - startTimestamp) / 1000);
      setAccumulatedSeconds(prev => prev + elapsed);
    }
    setStartTimestamp(null);
  }

  function resetTimer() {
    if (saving.current) return;
    clearInterval(tickRef.current);
    setStartTimestamp(null);
    setAccumulatedSeconds(0);
    setDisplaySeconds(0);
    setGoalMinutes(0);
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (stored?.sessionId === sessionId) localStorage.removeItem(storageKey);
    } catch { /* Storage is optional. */ }
    setSessionId(newSessionId());
  }

  async function saveSession() {
    if (saving.current) return saving.current;
    const totalSeconds = getElapsed();
    if (totalSeconds < 60) {
      return { ok: false, reason: 'too_short' };
    }
    if (!selectedCourse) {
      return { ok: false, reason: 'no_course' };
    }
    const id = encodeURIComponent(currentUser.uid) + ':' + sessionId;
    saving.current = addStudySession(id, {
      courseName: selectedCourse, durationSeconds: totalSeconds, date: new Date().toISOString(),
    }).then(session => {
      saving.current = null;
      resetTimer();
      return { ok: true, totalSeconds: session.durationSeconds, courseName: session.courseName };
    }).catch(error => {
      saving.current = null;
      console.error('Error saving session:', error);
      return { ok: false, reason: 'error' };
    });
    return saving.current;
  }

  function setCourse(name, color) {
    setSelectedCourse(name);
    setSelectedCourseColor(color || '#EF0107');
  }

  return (
    <TimerContext.Provider value={{
      isActive,
      displaySeconds,
      selectedCourse,
      selectedCourseColor,
      goalMinutes,
      getElapsed,
      startTimer,
      pauseTimer,
      resetTimer,
      saveSession,
      setCourse,
      setGoalMinutes: handleSetGoal
    }}>
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside TimerProvider');
  return ctx;
}
