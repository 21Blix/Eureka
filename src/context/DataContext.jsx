import React, { createContext, useContext, useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { createSessionHistory, changedFields } from './data-cache';
import { startOfWeek, addWeeks, parseISO } from 'date-fns';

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
        tasksData.push({ id: d.id, ...d.data() });
      });

      setCourses(coursesData);
      setTimetable(timetableData);
      setTasks(tasksData);

      // Now auto-generate tasks for the current week if needed
      await autoGenerateCurrentTasks(uid, coursesData, tasksData);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentUser]);

  // Helper: auto-generate current tasks based on course propagation
  const autoGenerateCurrentTasks = async (uid, coursesList, currentTasksList) => {
    const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const currentStartStr = currentStart.toISOString();

    const coursesToGenerate = coursesList.filter(c => c.generateTasks !== false);
    const newTasksPromises = [];
    const addedLocalTasks = [];

    for (const course of coursesToGenerate) {
      // Find all tasks for this course
      const courseTasks = currentTasksList.filter(t => t.courseId === course.id);
      
      if (courseTasks.length === 0) {
        // No task has ever been generated for this course. Generate for the current week.
        const taskData = {
          userId: uid,
          courseId: course.id,
          courseName: course.name,
          weekStart: currentStartStr,
          completed: false,
          topicStudied: false,
          writtenToNotebook: false,
          notes: '',
          createdAt: Timestamp.now()
        };
        newTasksPromises.push(
          addDoc(collection(db, 'tasks'), taskData).then(docRef => {
            addedLocalTasks.push({ id: docRef.id, ...taskData });
          })
        );
      } else {
        // Find the latest task by weekStart date
        const sorted = [...courseTasks].sort((a, b) => new Date(b.weekStart) - new Date(a.weekStart));
        const latestTask = sorted[0];

        // If the latest task is completed
        if (latestTask.completed) {
          const latestWeekStart = new Date(latestTask.weekStart);
          const nextWeekStart = addWeeks(latestWeekStart, 1);
          const nextWeekStartStr = nextWeekStart.toISOString();

          // We only auto-propagate up to the current week
          if (nextWeekStart <= currentStart) {
            const hasNextWeek = courseTasks.some(t => t.weekStart === nextWeekStartStr);
            if (!hasNextWeek) {
              const taskData = {
                userId: uid,
                courseId: course.id,
                courseName: course.name,
                weekStart: nextWeekStartStr,
                completed: false,
                topicStudied: false,
                writtenToNotebook: false,
                notes: '',
                createdAt: Timestamp.now()
              };
              newTasksPromises.push(
                addDoc(collection(db, 'tasks'), taskData).then(docRef => {
                  addedLocalTasks.push({ id: docRef.id, ...taskData });
                })
              );
            }
          }
        }
      }
    }

    if (newTasksPromises.length > 0) {
      await Promise.all(newTasksPromises);
      setTasks(prev => [...prev, ...addedLocalTasks]);
    }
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
    await autoGenerateCurrentTasks(currentUser.uid, [...courses, newCourseObj], tasks);
    return newCourseObj;
  };

  const updateCourse = async (courseId, updateData) => {
    const changes = changedFields(courses.find(c => c.id === courseId), updateData);
    if (Object.keys(changes).length === 0) return;
    await updateDoc(doc(db, 'courses', courseId), changes);
    setCourses(prev => prev.map(c => c.id === courseId ? { ...c, ...changes } : c));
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
    const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const docData = {
      userId: currentUser.uid,
      courseName: courseName,
      weekStart: currentStart.toISOString(),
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
    
    let updatedTask = null;
    // We update local state tasks
    setTasks(prev => {
      const newTasks = prev.map(t => {
        if (t.id === taskId) {
          updatedTask = { ...t, ...updateData };
          return updatedTask;
        }
        return t;
      });

      // Trigger week propagation check asynchronously after updating
      if (updatedTask && updatedTask.completed && !updatedTask.isCustom) {
        const courseTasks = newTasks.filter(t => t.courseId === updatedTask.courseId);
        const sorted = [...courseTasks].sort((a, b) => new Date(b.weekStart) - new Date(a.weekStart));
        
        // If the updated task is the latest week task, check if we need to generate next week
        if (sorted[0] && sorted[0].id === taskId) {
          const latestWeekStart = new Date(updatedTask.weekStart);
          const nextWeekStart = addWeeks(latestWeekStart, 1);
          const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });

          if (nextWeekStart <= currentStart) {
            const nextWeekStartStr = nextWeekStart.toISOString();
            const hasNextWeek = courseTasks.some(t => t.weekStart === nextWeekStartStr);
            if (!hasNextWeek) {
              const newDocData = {
                userId: currentUser.uid,
                courseId: updatedTask.courseId,
                courseName: updatedTask.courseName,
                weekStart: nextWeekStartStr,
                completed: false,
                topicStudied: false,
                writtenToNotebook: false,
                notes: '',
                createdAt: Timestamp.now()
              };
              
              // We run addDoc asynchronously and append to state
              addDoc(collection(db, 'tasks'), newDocData).then(docRef => {
                setTasks(currentTasks => [...currentTasks, { id: docRef.id, ...newDocData }]);
              }).catch(err => {
                console.error("Error creating next week task:", err);
              });
            }
          }
        }
      }

      return newTasks;
    });
  };

  const deleteTask = async (taskId) => {
    await deleteDoc(doc(db, 'tasks', taskId));
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  // ─── STUDY SESSIONS CRUD ─────────────────────────────────────
  const addStudySession = async (sessionFields) => {
    const docData = {
      ...sessionFields,
      createdAt: Timestamp.now()
    };
    const docRef = await addDoc(collection(db, 'study_sessions'), docData);
    const newSession = { id: docRef.id, ...docData };
    history.add(newSession);
    return newSession;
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
