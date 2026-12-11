import React, { createContext, useContext, useState, useEffect, useSyncExternalStore } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, runTransaction, Timestamp } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { createSessionHistory, changedFields } from './data-cache';
import { studyWeek, createOnce } from './retry-safe';

import { createPlanner } from './planning';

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
  const key = [screen, week, day, pages].join('/');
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
  return <p role="alert">Couldn’t load this screen. <button onClick={retry}>Retry</button></p>;
}

export function DataProvider({ children }) {
  const { currentUser } = useAuth();
  return <AccountData key={currentUser?.uid ?? 'signed-out'} currentUser={currentUser}>{children}</AccountData>;
}

function AccountData({ currentUser, children }) {
  const [planner] = useState(() => createPlanner(db, currentUser?.uid));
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
      userId: currentUser.uid,
      createdAt: Timestamp.now()
    };
    const docRef = doc(collection(db, 'timetable'));
    await runTransaction(db, async tx => {
      const course = await tx.get(doc(db, 'courses', itemFields.courseId));
      if (!course.exists() || course.data().deleting || course.data().userId !== currentUser.uid) {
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

  // ─── TASKS CRUD ───────────────────────────────────────────────
  const addCustomTask = async (courseName) => {
    const docData = {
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

  const updateTask = async (taskId, updateData) => {
    await updateDoc(doc(db, 'tasks', taskId), updateData);
    
    const original = planner.find('tasks', taskId);
    if (!original) return;
    const updated = { ...original, ...updateData };
    planner.writeLocal('tasks', updated);
    if (original.completed || original.isCustom || updateData.completed !== true) return;
    const course = planner.find('courses', original.courseId);
    if (course && (!course.latestTaskId || course.latestTaskId === taskId)) {
      await planner.generate(course, studyWeek(), [updated]);
    }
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
    const fields = { ...sessionFields, userId: currentUser.uid, createdAt: Timestamp.now() };
    const saved = await runTransaction(db, tx => createOnce(tx, ref, fields));
    const session = { ...saved, id: sessionId };
    history.add(session);
    return session;
  };

  // WIPE DATA
  const wipeOldData = async () => {
    await planner.clearScoped('timetable');
    await planner.clearScoped('tasks');
    const courses = await getDocs(query(collection(db, 'courses'), where('userId','==',currentUser.uid)));
    await Promise.all(courses.docs.map(d => planner.generate({ ...d.data(), id:d.id }, studyWeek(), [], true)));
  };

  return (
    <DataContext.Provider value={{
      planner,
      studySessions,
      loadStudySessions: history.load,
      addCourse,
      updateCourse,
      deleteCourse,
      addTimetableItem,
      deleteTimetableItem,
      addCustomTask,
      updateTask,
      deleteTask,
      addStudySession,
      wipeOldData
    }}>
      {children}
    </DataContext.Provider>
  );
}
