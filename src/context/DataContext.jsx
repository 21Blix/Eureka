import React, { createContext, useContext, useMemo, useState, useEffect, useSyncExternalStore } from 'react';
import { db } from '../firebase';
import { onSnapshot, getDoc, collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, runTransaction, Timestamp } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { createSessionHistory, changedFields } from './data-cache';
import { studyWeek, createOnce } from './retry-safe';

import { initializeSemester, switchSemester, carryCourse } from './semesters';
import { semesterViews } from './semester-views';
import { createPlanner } from './planning';
import { validateAndNormalizePreset, planPresetImport } from './presets';
import {
  SemesterSetupScreen,
  SemesterLoadingScreen,
  SemesterErrorScreen,
} from '../components/SemesterGate';
import StateCard from '../components/StateCard';

const DataContext = createContext();

export function useData() {
  return useContext(DataContext);
}

const empty = [];
export function usePlanningScreen(screen, selectedWeek, pages = 0) {
  const data = useData();
  const { planner } = data;
  const { cache } = planner;
  useSyncExternalStore(cache.subscribe, cache.version);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    function tick() { setNow(new Date()); }
    const interval = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const today = studyWeek(now);
  const day = now.toLocaleDateString('en-US', { weekday: 'long' });
  const week = selectedWeek || today;
  const key = [data.semester?.id, screen, week, day, pages].join('/');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    let active = true;
    const run = () => {
      setState({ key, loading: true });
      planner.loadScreen(screen, { week, today, day, pages }).then(
        () => { if (active) setState({ key }); },
        error => { if (active) setState({ key, error }); }
      );
    };
    run();
    window.addEventListener('online', run);
    return () => { active = false; window.removeEventListener('online', run); };
  }, [planner, screen, week, today, day, pages, key, attempt]);

  const tasks = new Map();
  for (const row of cache.get('tasks/' + week)?.rows ?? empty) tasks.set(row.id, row);
  let more = false;
  if (week === today) for (let i = 0; i < pages; i++) {
    const page = cache.get('tasks/' + week + '/' + i);
    if (!page) break;
    for (const row of page.rows) tasks.set(row.id, row);
    more = page.more;
  }
  return {
    ...data, today, week, more, tasks: [...tasks.values()],
    courses: cache.get('courses')?.rows ?? empty,
    timetable: cache.get('timetable')?.rows ?? cache.get('timetable/' + day)?.rows ?? empty,
    loading: state.key !== key || !!state.loading, error: state.key === key && state.error,
    retry: () => setAttempt(n => n + 1),
  };
}

export function PlanningError({ retry }) {
  return (
    <div className="page-shell">
      <StateCard
        variant="error"
        title="Couldn’t load this screen"
        message="Check your connection and try again."
        action={
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Retry
          </button>
        }
      />
    </div>
  );
}

export function DataProvider({ children }) {
  const { currentUser } = useAuth();
  return <SemesterAccount key={currentUser?.uid ?? 'signed-out'} currentUser={currentUser}>{children}</SemesterAccount>;
}

function SemesterAccount({ currentUser, children }) {
  const uid = currentUser?.uid;
  const [state, setState] = useState({});
  const [attempt, retry] = useState(0);
  const [resuming, setResuming] = useState(false);
  useEffect(() => {
    if (!uid) return;
    let version = 0;
    setState({});
    let activeId;
    const stop = onSnapshot(doc(db, 'semesterPrefs', uid), { includeMetadataChanges: true }, async snap => {
      // A missing cached preference is insufficient to select the legacy account-wide queries.
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const id = snap.data()?.activeSemesterId;
      if (id && id === activeId && snap.data().status === 'ready') return;
      activeId = snap.data()?.status === 'ready' ? id : null;
      const token = ++version;
      const pref = snap.data();
      if (!pref || pref.status === 'migrating') {
        setState({
          ready: !pref,
          migrating: !!pref,
          migrationStep: pref?.migrationCollection ?? 0,
        });
        return;
      }
      try {
        const term = await getDoc(doc(db, 'semesters', pref.activeSemesterId));
        if (term.data()?.status !== 'active') throw Error('Active semester unavailable.');
        if (token === version) setState({ ready: true, semester: { ...term.data(), id: term.id } });
      } catch (error) { if (token === version) setState({ error }); }
    }, error => setState({ error }));
    return () => { version++; stop(); };
  }, [uid, attempt]);
  async function setup(name) {
    setResuming(true);
    setState(s => (s.error ? { ...s, error: null } : s));
    try { return await initializeSemester(db, uid, name); }
    catch (error) {
      setState(s => ({ ...s, error }));
      throw error;
    } finally { setResuming(false); }
  }
  if (uid && !state.ready) {
    if (state.migrating) {
      return (
        <SemesterSetupScreen
          migrationStep={state.migrationStep ?? 0}
          resuming={resuming}
          error={state.error}
          onResume={() => setup('').catch(() => {})}
        />
      );
    }
    if (state.error) {
      return (
        <SemesterErrorScreen
          error={state.error}
          onRetry={() => retry(n => n + 1)}
        />
      );
    }
    return <SemesterLoadingScreen />;
  }
  return <AccountData setup={setup} currentUser={currentUser} semester={state.semester ?? null}>{children}</AccountData>;
}

function AccountData({ currentUser, semester, setup, children }) {
  const uid = currentUser?.uid;
  const planner = useMemo(() => createPlanner(db, uid, undefined, semester), [uid, semester]);
  const views = useMemo(() => uid && semesterViews(db, uid), [uid]);
  const termFields = semester ? { semesterId: semester.id } : {};
  const [studySessions, setStudySessions] = useState([]);
  const [history] = useState(() => createSessionHistory(async () => {
    const sessionsQuery = query(collection(db, 'study_sessions'), where('userId', '==', currentUser.uid));
    const snapshot = await getDocs(sessionsQuery);
    return snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
  }, setStudySessions));

  // ─── COURSES CRUD ───────────────────────────────────────────
  const addCourse = async (courseFields) => {
    const docData = {
      ...courseFields,
      ...termFields,
      userId: currentUser.uid,
      createdAt: Timestamp.now()
    };
    const docRef = await addDoc(collection(db, 'courses'), docData);
    const newCourseObj = { id: docRef.id, ...docData };
    
    planner.writeLocal('courses', newCourseObj);
    await planner.generate(newCourseObj, studyWeek(), [], true);
    return newCourseObj;
  };

  const updateCourse = async (courseId, updateData) => {
    const course = planner.find('courses', courseId);
    const changes = changedFields(course, updateData);
    if (Object.keys(changes).length === 0) return;
    await updateDoc(doc(db, 'courses', courseId), changes);
    const updated = { ...planner.find('courses', courseId), ...changes };
    planner.writeLocal('courses', updated);
    if (changes.generateTasks === true) await planner.generate(updated, studyWeek());
  };

  const deleteCourse = async courseId => {
    // Keep the course visible until all its children have been removed so a partial failure can be retried.
    const courseRef = doc(db, 'courses', courseId);
    await updateDoc(courseRef, { deleting: true });
    const course = planner.find('courses', courseId);
    if (course) planner.writeLocal('courses', { ...course, deleting: true });
    await planner.clearScoped('tasks', courseId);
    await planner.clearScoped('timetable', courseId);
    await deleteDoc(courseRef);
    planner.writeLocal('courses', { id: courseId }, true);
  };

  // ─── TIMETABLE CRUD ───────────────────────────────────────────
  const addTimetableItem = async (itemFields) => {
    const docData = {
      ...itemFields,
      ...termFields,
      userId: currentUser.uid,
      createdAt: Timestamp.now()
    };
    const docRef = doc(collection(db, 'timetable'));
    await runTransaction(db, async tx => {
      const course = await tx.get(doc(db, 'courses', itemFields.courseId));
      if (!course.exists() || course.data().deleting || (course.data().semesterId ?? null) !== (semester?.id ?? null) || course.data().userId !== currentUser.uid) {
        throw new Error('This course is unavailable.');
      }
      tx.set(docRef, docData);
    });
    const newItem = { id: docRef.id, ...docData };
    planner.writeLocal('timetable', newItem);
    return newItem;
  };

  const deleteTimetableItem = async (itemId) => {
    await deleteDoc(doc(db, 'timetable', itemId));
    planner.writeLocal('timetable', {id:itemId}, true);
  };

  const updateTimetableItem = async (itemId, updateData) => {
    const existing = planner.find('timetable', itemId);
    const changes = changedFields(existing, updateData);
    if (Object.keys(changes).length === 0) return;
    await updateDoc(doc(db, 'timetable', itemId), changes);
    if (existing) planner.writeLocal('timetable', { ...existing, ...changes });
  };

  // ─── TASKS CRUD ───────────────────────────────────────────────
  const addCustomTask = async (courseName) => {
    const docData = {
      ...termFields,
      userId: currentUser.uid,
      courseName: courseName,
      weekStart: studyWeek(),
      completed: false,
      topicStudied: false,
      writtenToNotebook: false,
      notes: '',
      isCustom: true,
      createdAt: Timestamp.now()
    };
    const docRef = await addDoc(collection(db, 'tasks'), docData);
    const newTaskObj = { id: docRef.id, ...docData };
    planner.writeLocal('tasks', newTaskObj);
    return newTaskObj;
  };

  const updateTaskNotes = async (taskId, notes) => {
    await updateDoc(doc(db, 'tasks', taskId), { notes });
    const current = planner.find('tasks', taskId);
    if (current) planner.writeLocal('tasks', { ...current, notes });
  };

  const deleteTask = async (taskId) => {
    const task = planner.find('tasks', taskId);
    const target = doc(db, 'tasks', taskId);
    if (!task?.courseId || task.isCustom) {
      await deleteDoc(target);
    } else {
      const courseRef = doc(db, 'courses', task.courseId);
      const remaining = await planner.latestForCourse(task.courseId, taskId);
      const latestTaskId = await runTransaction(db, async tx => {
        const course = await tx.get(courseRef);
        let latestId = course.data()?.latestTaskId ?? null;
        if (course.exists() && course.data().latestTaskId === taskId) {
          const prior = remaining && await tx.get(doc(db, 'tasks', remaining.id));
          latestId = prior?.exists() ? remaining.id : null;
          tx.update(courseRef, { latestTaskId: latestId });
        }
        tx.delete(target);
        return latestId;
      });
      const course = planner.find('courses', task.courseId);
      if (course) planner.writeLocal('courses', { ...course, latestTaskId });
    }
    planner.writeLocal('tasks', {id:taskId}, true);
  };

  const addStudySession = async (sessionId, sessionFields) => {
    const ref = doc(db, 'study_sessions', sessionId);
    if ((sessionFields.semesterId ?? null) !== (semester?.id ?? null)) throw Error('The timer belongs to another semester.');
    const fields = { ...sessionFields, userId: currentUser.uid, createdAt: Timestamp.now() };
    const saved = await runTransaction(db, tx => createOnce(tx, ref, fields));
    const session = { ...saved, id: sessionId };
    history.add(session);
    return session;
  };

  // IMPORT PRESET (courses + timetable)
  const importPreset = async (rawPreset, mode = 'merge') => {
    const validated = validateAndNormalizePreset(rawPreset);
    if (!validated.ok) throw new Error(validated.error);
    const preset = validated.preset;

    await planner.loadScreen('presets', { week: studyWeek(), today: studyWeek(), day: '', pages: 0 });
    const existingCourses = planner.cache.get('courses')?.rows ?? [];
    const existingTimetable = planner.cache.get('timetable')?.rows ?? [];

    const plan = planPresetImport(preset, existingCourses, existingTimetable, mode);

    if (plan.mode === 'replace') {
      for (const course of existingCourses) {
        await deleteCourse(course.id);
      }
      await planner.clearScoped('timetable');
    }

    const indexToCourseId = new Map();
    for (const reused of plan.coursesReused) {
      indexToCourseId.set(reused.presetIndex, reused.existingCourse.id);
    }
    for (const course of plan.coursesToCreate) {
      const created = await addCourse({
        name: course.name,
        color: course.color,
        generateTasks: course.generateTasks,
      });
      indexToCourseId.set(course.presetIndex, created.id);
    }

    let slotsCreated = 0;
    for (const slot of plan.slotsToCreate) {
      const courseId = slot.existingCourseId ?? indexToCourseId.get(slot.courseIndex);
      if (!courseId) continue;
      await addTimetableItem({
        courseId,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
      slotsCreated++;
    }

    return {
      coursesCreated: plan.coursesToCreate.length,
      coursesReused: plan.coursesReused.length,
      coursesRemoved: plan.coursesToRemove.length,
      slotsCreated,
      slotsSkipped: plan.slotsSkipped,
    };
  };

  // WIPE DATA
  const wipeOldData = async () => {
    const courses = await getDocs(query(collection(db, 'courses'), where('userId','==',currentUser.uid),
      ...(semester ? [where('semesterId', '==', semester.id)] : [])));
    // Legacy pointers can reference random IDs. Clear them while the targets still exist.
    await Promise.all(courses.docs.filter(d => d.data().latestTaskId).map(async d => {
      await updateDoc(d.ref, { latestTaskId: null });
      planner.writeLocal('courses', { ...d.data(), id: d.id, latestTaskId: null });
    }));
    await planner.clearScoped('timetable');
    await planner.clearScoped('tasks');
    await Promise.all(courses.docs.map(d => planner.generate({ ...d.data(), id:d.id, latestTaskId:null }, studyWeek(), [], true)));
  };

  return (
    <DataContext.Provider value={{
      ...views, semester,
      initializeSemester: setup,
      archiveSemester: options => switchSemester(db, uid, semester.id, options),
      carryCourse: async id => {
        const copy = await carryCourse(db, uid, id, semester.id);
        planner.writeLocal('courses', copy);
        await planner.generate(copy, studyWeek(), [], !copy.latestTaskId);
        return copy;
      },
      planner,
      studySessions,
      loadStudySessions: history.load,
      addCourse,
      updateCourse,
      deleteCourse,
      addTimetableItem,
      updateTimetableItem,
      deleteTimetableItem,
      addCustomTask,
      updateTaskNotes,
      setTaskProgress: planner.setTaskProgress,
      deleteTask,
      addStudySession,
      importPreset,
      wipeOldData
    }}>
      {children}
    </DataContext.Provider>
  );
}
