import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useData } from './DataContext';

const TimerContext = createContext(null);

const LS_KEY = 'eureka-timer-state';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveToStorage(state) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

function clearStorage() {
  localStorage.removeItem(LS_KEY);
}

export function TimerProvider({ children }) {
  const saved = loadFromStorage();
  const { addStudySession } = useData();

  // accumulatedSeconds = total seconds before current run segment
  const [accumulatedSeconds, setAccumulatedSeconds] = useState(saved?.accumulatedSeconds ?? 0);
  // startTimestamp = Date.now() ms when timer last started; null when paused
  const [startTimestamp, setStartTimestamp] = useState(saved?.startTimestamp ?? null);
  const [selectedCourse, setSelectedCourse] = useState(saved?.selectedCourse ?? '');
  const [selectedCourseColor, setSelectedCourseColor] = useState(saved?.selectedCourseColor ?? '#EF0107');
  const [goalMinutes, setGoalMinutes] = useState(saved?.goalMinutes ?? -2);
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
    if (accumulatedSeconds > 0 || isActive || goalMinutes !== -2) {
      saveToStorage({ accumulatedSeconds, startTimestamp, selectedCourse, selectedCourseColor, goalMinutes });
    } else {
      clearStorage();
    }
  }, [accumulatedSeconds, startTimestamp, selectedCourse, selectedCourseColor, goalMinutes]);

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
    setStartTimestamp(Date.now());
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
    clearInterval(tickRef.current);
    setStartTimestamp(null);
    setAccumulatedSeconds(0);
    setDisplaySeconds(0);
    setGoalMinutes(-2);
    clearStorage();
  }

  async function saveSession(userId) {
    const totalSeconds = getElapsed();
    if (totalSeconds < 60) {
      return { ok: false, reason: 'too_short' };
    }
    if (!selectedCourse) {
      return { ok: false, reason: 'no_course' };
    }
    try {
      await addStudySession({
        userId,
        courseName: selectedCourse,
        durationSeconds: totalSeconds,
        date: new Date().toISOString()
      });
      resetTimer();
      return { ok: true, totalSeconds, courseName: selectedCourse };
    } catch (err) {
      console.error('Error saving session:', err);
      return { ok: false, reason: 'error' };
    }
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
