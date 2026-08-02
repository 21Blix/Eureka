import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { format, startOfWeek, endOfWeek, isBefore, startOfToday } from 'date-fns';
import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';

export default function WeeklyTasks() {
  const { currentUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customTaskName, setCustomTaskName] = useState('');
  
  // Weekly bounds
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 }); // Monday
  const currentEnd = endOfWeek(new Date(), { weekStartsOn: 1 });

  useEffect(() => {
    generateAndFetchTasks();
  }, [currentUser]);

  async function generateAndFetchTasks() {
    setLoading(true);
    try {
      // 1. Fetch distinct courses from timetable
      const timetableQ = query(collection(db, 'timetable'), where('userId', '==', currentUser.uid));
      const timetableSnap = await getDocs(timetableQ);
      const uniqueCourses = new Set();
      timetableSnap.forEach(doc => uniqueCourses.add(doc.data().name));
      
      // 2. Fetch all tasks for this week
      const tasksQ = query(
        collection(db, 'tasks'), 
        where('userId', '==', currentUser.uid),
        where('weekStart', '==', currentStart.toISOString())
      );
      const tasksSnap = await getDocs(tasksQ);
      
      const existingTaskCourses = new Set();
      const loadedTasks = [];
      tasksSnap.forEach(doc => {
        const data = doc.data();
        existingTaskCourses.add(data.courseName);
        loadedTasks.push({ id: doc.id, ...data });
      });

      // 3. Generate missing tasks for the current week
      const newTasksPromises = [];
      uniqueCourses.forEach(courseName => {
        if (!existingTaskCourses.has(courseName)) {
          newTasksPromises.push(
            addDoc(collection(db, 'tasks'), {
              userId: currentUser.uid,
              courseName,
              weekStart: currentStart.toISOString(),
              completed: false,
              notes: '',
              createdAt: Timestamp.now()
            })
          );
        }
      });
      
      if (newTasksPromises.length > 0) {
        await Promise.all(newTasksPromises);
        // re-fetch after generating
        const updatedTasksSnap = await getDocs(tasksQ);
        const finalTasks = [];
        updatedTasksSnap.forEach(d => finalTasks.push({ id: d.id, ...d.data() }));
        setTasks(finalTasks);
      } else {
        setTasks(loadedTasks);
      }

    } catch (error) {
      console.error("Error managing weekly tasks: ", error);
    }
    setLoading(false);
  }

  async function toggleTaskCompletion(taskId, currentStatus) {
    try {
      await updateDoc(doc(db, 'tasks', taskId), {
        completed: !currentStatus,
        completedAt: !currentStatus ? Timestamp.now() : null
      });
      setTasks(tasks.map(t => t.id === taskId ? { ...t, completed: !currentStatus } : t));
    } catch (error) {
      console.error("Error updating task: ", error);
    }
  }

  async function updateNotes(taskId, notes) {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { notes });
    } catch (error) {
      console.error("Error updating notes: ", error);
    }
  }

  // Handle local state notes update before saving to DB
  const handleNotesChange = (taskId, value) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, notes: value } : t));
  };

  const handleNotesBlur = (taskId, notes) => {
    updateNotes(taskId, notes);
  };

  async function handleAddCustomTask(e) {
    e.preventDefault();
    if (!customTaskName.trim()) return;

    try {
      const docRef = await addDoc(collection(db, 'tasks'), {
        userId: currentUser.uid,
        courseName: customTaskName, // using courseName field for task title
        weekStart: currentStart.toISOString(),
        completed: false,
        notes: '',
        isCustom: true,
        createdAt: Timestamp.now()
      });
      
      setTasks([...tasks, {
        id: docRef.id,
        userId: currentUser.uid,
        courseName: customTaskName,
        weekStart: currentStart.toISOString(),
        completed: false,
        notes: '',
        isCustom: true,
      }]);
      setCustomTaskName('');
    } catch (error) {
      console.error("Error adding custom task", error);
    }
  }

  return (
    <div className="animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl mb-1">Weekly Study Tasks</h1>
          <p className="text-muted">
            Week of {format(currentStart, 'MMM do')} - {format(currentEnd, 'MMM do, yyyy')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-8 text-muted">Loading your tasks...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            
            <div className="card glass-panel mb-2 p-4">
              <form onSubmit={handleAddCustomTask} className="flex gap-3 m-0">
                <input 
                  type="text"
                  className="form-input flex-1 py-2"
                  placeholder="Add a custom one-off task..."
                  value={customTaskName}
                  onChange={(e) => setCustomTaskName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary py-2 px-4 whitespace-nowrap">
                  Add Task
                </button>
              </form>
            </div>

            <h3 className="text-xl mb-2 flex items-center gap-2">
              <Circle size={20} className="text-warning"/> Pending Tasks
            </h3>
            {tasks.filter(t => !t.completed).length === 0 ? (
              <div className="card text-center py-8 text-muted border-dashed">
                <CheckCircle2 size={32} className="mx-auto mb-2 text-success opacity-50" />
                <p>All caught up for this week!</p>
              </div>
            ) : (
              tasks.filter(t => !t.completed).map(task => (
                <div key={task.id} className="card glass-panel flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <button 
                      className="btn-icon p-0 text-text-secondary hover:text-success"
                      onClick={() => toggleTaskCompletion(task.id, task.completed)}
                    >
                      <Circle size={24} />
                    </button>
                    <h4 className="text-lg m-0 flex-1">{task.courseName}</h4>
                  </div>
                  <textarea
                    className="form-input text-sm resize-none bg-bg-primary/50"
                    placeholder="Add specific notes, assignments, or topics to cover..."
                    rows={3}
                    value={task.notes || ''}
                    onChange={(e) => handleNotesChange(task.id, e.target.value)}
                    onBlur={(e) => handleNotesBlur(task.id, e.target.value)}
                  />
                </div>
              ))
            )}
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-xl mb-2 flex items-center gap-2">
              <CheckCircle2 size={20} className="text-success"/> Completed
            </h3>
            {tasks.filter(t => t.completed).length === 0 ? (
              <div className="card text-center py-8 text-muted border-dashed">
                <p>No tasks completed yet this week.</p>
              </div>
            ) : (
              tasks.filter(t => t.completed).map(task => (
                <div key={task.id} className="card opacity-60 flex flex-col gap-3 transition-opacity hover:opacity-100">
                  <div className="flex items-center gap-3">
                    <button 
                      className="btn-icon p-0 text-success"
                      onClick={() => toggleTaskCompletion(task.id, task.completed)}
                    >
                      <CheckCircle2 size={24} />
                    </button>
                    <h4 className="text-lg m-0 flex-1 line-through">{task.courseName}</h4>
                  </div>
                  {task.notes && (
                    <div className="text-sm text-muted bg-bg-primary p-3 rounded-lg">
                      {task.notes}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
