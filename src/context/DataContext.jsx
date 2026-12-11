import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, runTransaction, Timestamp } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { createSessionHistory, changedFields } from './data-cache';
import { studyWeek, legacyWeek, latestTasks, reconcileCourse, createOnce } from './retry-safe';

const DataContext = createContext();

export function useData() {
  return useContext(DataContext);
}

export function DataProvider({ children }) {
  const { currentUser } = useAuth();
  return <AccountData key={currentUser?.uid ?? 'signed-out'} currentUser={currentUser}>{children}</AccountData>;
}

function AccountData({ currentUser, children }) {
  const [courses, setCourses] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [studySessions, setStudySessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const needsReconciliation = useRef(false);
  const [history] = useState(() => createSessionHistory(async () => {
    const sessionsQuery = query(collection(db, 'study_sessions'), where('userId', '==', currentUser.uid));
    const snapshot = await getDocs(sessionsQuery);
    return snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
  }, setStudySessions));

  // Load the shared planning data. Analytics requests session history separately.
  const fetchData = async () => {
    if (!currentUser) {
      setCourses([]);
      setTimetable([]);
      setTasks([]);
      setStudySessions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const uid = currentUser.uid;
      const coursesQ = query(collection(db, 'courses'), where('userId', '==', uid));
      const timetableQ = query(collection(db, 'timetable'), where('userId', '==', uid));
      const tasksQ = query(collection(db, 'tasks'), where('userId', '==', uid));

      const [coursesSnap, timetableSnap, tasksSnap] = await Promise.all([
        getDocs(coursesQ),
        getDocs(timetableQ),
        getDocs(tasksQ),
      ]);

      const coursesData = [];
      coursesSnap.forEach(d => {
        coursesData.push({ id: d.id, ...d.data() });
      });
      coursesData.sort((a, b) => a.name.localeCompare(b.name));

      const timetableData = [];
      timetableSnap.forEach(d => {
        timetableData.push({ id: d.id, ...d.data() });
      });

      const tasksData = [];
      tasksSnap.forEach(d => {
        const data = d.data();
        tasksData.push({ ...data, id: d.id, weekStart: legacyWeek(data.weekStart) });
      });

      setCourses(coursesData);
      setTimetable(timetableData);
      setTasks(tasksData);

      // Now auto-generate tasks for the current week if needed
      if (tasksSnap.metadata.fromCache || coursesSnap.metadata.fromCache) {
        needsReconciliation.current = true;
      } else {
        needsReconciliation.current = false;
        await autoGenerateCurrentTasks(uid, coursesData, tasksData);
      }
    } catch (err) {
      needsReconciliation.current = true;
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const reconnect = () => { if (needsReconciliation.current) fetchData(); };
    window.addEventListener('online', reconnect);
    return () => window.removeEventListener('online', reconnect);
  }, [currentUser]);

  const autoGenerateCurrentTasks = async (uid, coursesList, currentTasksList) => {
    const latest = latestTasks(currentTasksList);
    const today = studyWeek();
    await Promise.all(coursesList.map(async course => {
      const last = latest.get(course.id);
      if (course.generateTasks === false) return;
      if (last && last.id === course.latestTaskId && (!last.completed || last.weekStart >= today)) return;
      try {
        const task = await runTransaction(db, tx => reconcileCourse(tx, {
          courseRef: doc(db, 'courses', course.id), courseId: course.id,
          taskRef: id => doc(db, 'tasks', id), uid, today, now: Timestamp.now(), latest: last,
        }));
        if (!task) return;
        setTasks(prev => prev.some(t => t.id === task.id) ? prev : [...prev, task]);
        setCourses(prev => prev.map(c => c.id === course.id ? { ...c, latestTaskId: task.id } : c));
      } catch (error) {
        needsReconciliation.current = true;
        console.error('Could not reconcile weekly task:', error);
      }
    }));
  };

  // ─── COURSES CRUD ───────────────────────────────────────────
  const addCourse = async (courseFields) => {
    const docData = {
      ...courseFields,
      userId: currentUser.uid,
      createdAt: Timestamp.now()
    };
    const docRef = await addDoc(collection(db, 'courses'), docData);
    const newCourseObj = { id: docRef.id, ...docData };
    
    setCourses(prev => {
      const updated = [...prev, newCourseObj];
      updated.sort((a, b) => a.name.localeCompare(b.name));
      return updated;
    });

    // Run task generation for the new course immediately
    await autoGenerateCurrentTasks(currentUser.uid, [newCourseObj], []);
    return newCourseObj;
  };

  const updateCourse = async (courseId, updateData) => {
    const changes = changedFields(courses.find(c => c.id === courseId), updateData);
    if (Object.keys(changes).length === 0) return;
    await updateDoc(doc(db, 'courses', courseId), changes);
    setCourses(prev => prev.map(c => c.id === courseId ? { ...c, ...changes } : c));
    if (changes.generateTasks === true) {
      const course = courses.find(c => c.id === courseId);
      if (course) await autoGenerateCurrentTasks(currentUser.uid, [{ ...course, ...changes }], tasks);
    }
  };

  const deleteCourse = async (courseId) => {
    await deleteDoc(doc(db, 'courses', courseId));
    setCourses(prev => prev.filter(c => c.id !== courseId));

    // Cascade delete local and remote timetable items
    const timetableToDelete = timetable.filter(t => t.courseId === courseId);
    const deleteTimetablePromises = timetableToDelete.map(t => deleteDoc(doc(db, 'timetable', t.id)));
    setTimetable(prev => prev.filter(t => t.courseId !== courseId));

    // Cascade delete local and remote tasks
    const tasksToDelete = tasks.filter(t => t.courseId === courseId);
    const deleteTasksPromises = tasksToDelete.map(t => deleteDoc(doc(db, 'tasks', t.id)));
    setTasks(prev => prev.filter(t => t.courseId !== courseId));

    await Promise.all([...deleteTimetablePromises, ...deleteTasksPromises]);
  };

  // ─── TIMETABLE CRUD ───────────────────────────────────────────
  const addTimetableItem = async (itemFields) => {
    const docData = {
      ...itemFields,
      userId: currentUser.uid,
      createdAt: Timestamp.now()
    };
    const docRef = await addDoc(collection(db, 'timetable'), docData);
    const newItem = { id: docRef.id, ...docData };
    setTimetable(prev => [...prev, newItem]);
    return newItem;
  };

  const deleteTimetableItem = async (itemId) => {
    await deleteDoc(doc(db, 'timetable', itemId));
    setTimetable(prev => prev.filter(t => t.id !== itemId));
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
    setTasks(prev => [...prev, newTaskObj]);
    return newTaskObj;
  };

  const updateTask = async (taskId, updateData) => {
    await updateDoc(doc(db, 'tasks', taskId), updateData);
    
    const applyUpdate = list => list.map(t => t.id === taskId ? { ...t, ...updateData } : t);
    setTasks(applyUpdate);
    const original = tasks.find(t => t.id === taskId);
    if (!original || original.completed || original.isCustom || updateData.completed !== true) return;
    if (latestTasks(tasks).get(original.courseId)?.id !== taskId) return;
    const course = courses.find(c => c.id === original.courseId);
    if (course) await autoGenerateCurrentTasks(currentUser.uid, [course], applyUpdate(tasks));
  };

  const deleteTask = async (taskId) => {
    const task = tasks.find(t => t.id === taskId);
    const target = doc(db, 'tasks', taskId);
    if (!task?.courseId || task.isCustom) {
      await deleteDoc(target);
    } else {
      const courseRef = doc(db, 'courses', task.courseId);
      const remaining = latestTasks(tasks.filter(t => t.id !== taskId)).get(task.courseId);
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
      setCourses(prev => prev.map(c => c.id === task.courseId ? { ...c, latestTaskId } : c));
    }
    setTasks(prev => prev.filter(t => t.id !== taskId));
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
    const uid = currentUser.uid;
    const timetableToDelete = timetable.map(t => deleteDoc(doc(db, 'timetable', t.id)));
    setTimetable([]);

    const tasksToDelete = tasks.map(t => deleteDoc(doc(db, 'tasks', t.id)));
    setTasks([]);

    await Promise.all([...timetableToDelete, ...tasksToDelete]);
    await autoGenerateCurrentTasks(uid, courses, []);
  };

  return (
    <DataContext.Provider value={{
      courses,
      timetable,
      tasks,
      studySessions,
      loadStudySessions: history.load,
      loading,
      addCourse,
      updateCourse,
      deleteCourse,
      addTimetableItem,
      deleteTimetableItem,
      addCustomTask,
      updateTask,
      deleteTask,
      addStudySession,
      wipeOldData,
      refreshData: fetchData
    }}>
      {children}
    </DataContext.Provider>
  );
}
