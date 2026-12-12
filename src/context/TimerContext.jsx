import React, { createContext, useContext, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';
import { hasTimerDraft, resolveTimerCourse } from './timer-draft';

const TimerContext = createContext(null);
const LS_KEY = 'eureka-timer-state';

function freshTimer() {
  const sessionId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');
  return { sessionId, accumulatedSeconds: 0, startTimestamp: null, goalMinutes: 0 };
}

function elapsed(draft) {
  return (draft.accumulatedSeconds ?? 0) + (draft.startTimestamp == null ? 0 :
    Math.max(0, Math.floor((Date.now() - draft.startTimestamp) / 1000)));
}

function readDraft(key) {
  try {
    return key ? JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(LS_KEY)) : null;
  } catch { return null; }
}

export function TimerProvider({ children }) {
  const { currentUser } = useAuth();
  const { planner, semester, addStudySession } = useData();
  const semesterId = semester?.id ?? null;
  const storageKey = currentUser ? LS_KEY + ':' + currentUser.uid : null;
  const [initial] = useState(() => readDraft(storageKey));
  const [draft, setDraft] = useState(() => ({ ...freshTimer(), ...initial }));
  const saving = useRef(null);
  const [displaySeconds, setDisplaySeconds] = useState(() => elapsed(draft));
  const hasUnsavedSession = hasTimerDraft(draft);
  const isActive = draft.startTimestamp != null;
  useSyncExternalStore(planner.cache.subscribe, planner.cache.version);
  const courses = planner.cache.get('courses')?.rows;
  const { course, issue: draftIssue } = resolveTimerCourse(draft, semesterId, courses);

  // Compare the shared draft before changing it. A save can finish after another
  // tab has already reset the timer and started a different session.
  const stored = useRef(JSON.stringify(initial));
  const storageAvailable = useRef(true);
  function updateDraft(next) {
    if (storageKey && storageAvailable.current) {
      try {
        const latest = readDraft(storageKey);
        if (JSON.stringify(latest) !== stored.current) {
          stored.current = JSON.stringify(latest);
          setDraft({ ...freshTimer(), ...latest });
          return false;
        }
        if (hasTimerDraft(next)) localStorage.setItem(storageKey, JSON.stringify(next));
        else localStorage.removeItem(storageKey);
        if (localStorage.getItem(LS_KEY) === stored.current) localStorage.removeItem(LS_KEY);
      } catch { storageAvailable.current = false; }
    }
    stored.current = JSON.stringify(hasTimerDraft(next) ? next : null);
    setDraft(next);
    return true;
  }

  useEffect(() => {
    function sync(event) {
      if (!storageAvailable.current) return;
      if (event && event.key !== storageKey && event.key !== LS_KEY && event.key !== null) return;
      const latest = readDraft(storageKey);
      if (JSON.stringify(latest) === stored.current) return;
      stored.current = JSON.stringify(latest);
      setDraft({ ...freshTimer(), ...latest });
    }
    window.addEventListener('storage', sync);
    sync();
    return () => window.removeEventListener('storage', sync);
  }, [storageKey]);

  useEffect(() => {
    const tick = () => setDisplaySeconds(elapsed(draft));
    tick();
    if (!isActive) return;
    const interval = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [draft, isActive]);

  useEffect(() => {
    if (!isActive && !draft.accumulatedSeconds) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft.accumulatedSeconds, isActive]);

  function bindCourse(selected) {
    return { semesterId, courseId: selected.id, selectedCourse: selected.name, selectedCourseColor: selected.color || '#EF0107' };
  }

  const canConfigure = !draftIssue && (!!course || !semesterId);
  function currentSelection() {
    return course ? bindCourse(course) : { semesterId, courseId: null };
  }

  function resetTimer() {
    if (!saving.current) updateDraft({ ...freshTimer(), ...(course && !draftIssue ? bindCourse(course) : {}) });
  }

  async function saveSession() {
    if (saving.current) return saving.current;
    if (draftIssue) return { ok: false, reason: 'stale_draft' };
    const totalSeconds = elapsed(draft);
    if (totalSeconds < 60) return { ok: false, reason: 'too_short' };
    if (!course) return { ok: false, reason: 'no_course' };
    if (!updateDraft({ ...draft, ...bindCourse(course) })) return { ok: false, reason: 'draft_changed' };
    const submitted = stored.current;
    const id = encodeURIComponent(currentUser.uid) + ':' + draft.sessionId;
    saving.current = addStudySession(id, {
      courseId: course.id, ...(semesterId ? { semesterId, semesterName: semester.name } : {}),
      courseName: course.name, durationSeconds: totalSeconds, date: new Date().toISOString(),
    }).then(session => {
      saving.current = null;
      // A storage event may already have updated stored.current during the save.
      if (stored.current === submitted) resetTimer();
      return { ok: true, totalSeconds: session.durationSeconds, courseName: session.courseName };
    }).catch(error => {
      saving.current = null;
      console.error('Error saving session:', error);
      return { ok: false, reason: 'error' };
    });
    return saving.current;
  }

  return (
    <TimerContext.Provider value={{
      isActive, displaySeconds, hasUnsavedSession, draftIssue, canConfigure,
      selectedCourseId: course?.id ?? '',
      selectedCourse: course?.name ?? (hasUnsavedSession ? draft.selectedCourse : '') ?? '',
      selectedCourseColor: course?.color ?? draft.selectedCourseColor ?? '#EF0107',
      goalMinutes: draft.goalMinutes ?? 0,
      getElapsed: () => elapsed(draft),
      startTimer: () => {
        if (!isActive && !saving.current && canConfigure) updateDraft({ ...draft, ...currentSelection(), startTimestamp: Date.now() });
      },
      pauseTimer: () => {
        if (isActive && !saving.current) updateDraft({ ...draft, accumulatedSeconds: elapsed(draft), startTimestamp: null });
      },
      resetTimer, saveSession,
      setCourse: selected => {
        if (selected && !saving.current && !draftIssue) updateDraft({ ...draft, ...bindCourse(selected) });
      },
      setGoalMinutes: goalMinutes => {
        if (!saving.current && canConfigure) updateDraft({ ...draft, ...currentSelection(), goalMinutes });
      },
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
