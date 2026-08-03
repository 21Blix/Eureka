import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { CheckCircle2, Circle } from 'lucide-react';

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
      // 1. Fetch distinct courses from 'courses' collection
      const coursesQ = query(collection(db, 'courses'), where('userId', '==', currentUser.uid));
      const coursesSnap = await getDocs(coursesQ);
      const coursesMap = {};
      const coursesToGenerate = [];
      
      coursesSnap.forEach(doc => {
        const data = doc.data();
        coursesMap[doc.id] = data;
        if (data.generateTasks !== false) {
          coursesToGenerate.push({ id: doc.id, name: data.name });
        }
      });
      
      // 2. Fetch all tasks for this week
      const tasksQ = query(
        collection(db, 'tasks'), 
        where('userId', '==', currentUser.uid),
        where('weekStart', '==', currentStart.toISOString())
      );
      const tasksSnap = await getDocs(tasksQ);
      
      const existingTaskCourseIds = new Set();
      const loadedTasks = [];
      
      tasksSnap.forEach(doc => {
        const data = doc.data();
        if (data.courseId) existingTaskCourseIds.add(data.courseId);
        
        loadedTasks.push({ 
          id: doc.id, 
          ...data,
          displayCourseName: data.courseId && coursesMap[data.courseId] 
            ? coursesMap[data.courseId].name 
            : data.courseName
        });
      });

      // 3. Generate missing tasks for the current week
      const newTasksPromises = [];
      coursesToGenerate.forEach(course => {
        if (!existingTaskCourseIds.has(course.id)) {
          newTasksPromises.push(
            addDoc(collection(db, 'tasks'), {
              userId: currentUser.uid,
              courseId: course.id,
              courseName: course.name,
              weekStart: currentStart.toISOString(),
              completed: false,
              topicStudied: false,
              writtenToNotebook: false,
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
        updatedTasksSnap.forEach(d => {
          const data = d.data();
          finalTasks.push({ 
            id: d.id, 
            ...data,
            displayCourseName: data.courseId && coursesMap[data.courseId] 
              ? coursesMap[data.courseId].name 
              : data.courseName
          });
        });
        setTasks(finalTasks);
      } else {
        setTasks(loadedTasks);
      }

    } catch (error) {
      console.error("Error managing weekly tasks: ", error);
    }
    setLoading(false);
  }

  async function toggleTaskCheckpoint(taskId, field, currentFieldValue) {
    try {
      const task = tasks.find(t => t.id === taskId);
      const updatedFieldValue = !currentFieldValue;
      
      const updateData = { [field]: updatedFieldValue };
      
      const otherField = field === 'topicStudied' ? 'writtenToNotebook' : 'topicStudied';
      // Default to false if undefined for older tasks
      const otherFieldValue = task[otherField] || false; 
      
      const isCompleted = updatedFieldValue && otherFieldValue;
      
      updateData.completed = isCompleted;
      if (isCompleted) {
        updateData.completedAt = Timestamp.now();
      }
      
      await updateDoc(doc(db, 'tasks', taskId), updateData);
      
      setTasks(tasks.map(t => 
        t.id === taskId 
          ? { ...t, ...updateData } 
          : t
      ));
    } catch (error) {
      console.error("Error updating task: ", error);
    }
  }

  async function toggleTaskCompletion(taskId, currentStatus) {
    try {
      const updateData = {
        completed: !currentStatus,
        completedAt: !currentStatus ? Timestamp.now() : null
      };
      
      if (!currentStatus) {
        updateData.topicStudied = true;
        updateData.writtenToNotebook = true;
      } else {
        updateData.topicStudied = false;
        updateData.writtenToNotebook = false;
      }

      await updateDoc(doc(db, 'tasks', taskId), updateData);
      setTasks(tasks.map(t => t.id === taskId ? { ...t, ...updateData } : t));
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
        courseName: customTaskName,
        weekStart: currentStart.toISOString(),
        completed: false,
        topicStudied: false,
        writtenToNotebook: false,
        notes: '',
        isCustom: true,
        createdAt: Timestamp.now()
      });
      
      setTasks([...tasks, {
        id: docRef.id,
        userId: currentUser.uid,
        courseName: customTaskName,
        displayCourseName: customTaskName,
        weekStart: currentStart.toISOString(),
        completed: false,
        topicStudied: false,
        writtenToNotebook: false,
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
        <div className="flex flex-col gap-8">
          
          <div className="card max-w-2xl">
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

          <div className="flex flex-col gap-4">
            <h3 className="text-xl mb-2 flex items-center gap-2">
              <Circle size={20} className="text-warning"/> Pending Tasks
            </h3>
            
            {tasks.filter(t => !t.completed).length === 0 ? (
              <div className="card text-center py-8 text-muted border-dashed">
                <CheckCircle2 size={32} className="mx-auto mb-2 text-success opacity-50" />
                <p>All caught up for this week!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {tasks.filter(t => !t.completed).map(task => (
                  <div key={task.id} className="card">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                      <h4 className="text-lg m-0 font-semibold">{task.displayCourseName}</h4>
                      
                      <button 
                        className={`flex items-center justify-center gap-2 p-2 rounded-lg transition-colors border ${task.topicStudied ? 'bg-success/10 border-success/20 text-success' : 'hover:bg-bg-primary text-text-secondary border-bg-tertiary'}`}
                        onClick={() => toggleTaskCheckpoint(task.id, 'topicStudied', task.topicStudied || false)}
                      >
                        {task.topicStudied ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                        <span className="text-sm font-medium">Topic Studied</span>
                      </button>

                      <button 
                        className={`flex items-center justify-center gap-2 p-2 rounded-lg transition-colors border ${task.writtenToNotebook ? 'bg-success/10 border-success/20 text-success' : 'hover:bg-bg-primary text-text-secondary border-bg-tertiary'}`}
                        onClick={() => toggleTaskCheckpoint(task.id, 'writtenToNotebook', task.writtenToNotebook || false)}
                      >
                        {task.writtenToNotebook ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                        <span className="text-sm font-medium">Written to Notebook</span>
                      </button>
                    </div>
                    
                    <textarea
                      className="form-input text-sm resize-none bg-bg-primary/50 mt-4"
                      placeholder="Add specific notes, assignments, or topics to cover..."
                      rows={2}
                      value={task.notes || ''}
                      onChange={(e) => handleNotesChange(task.id, e.target.value)}
                      onBlur={(e) => handleNotesBlur(task.id, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-xl flex items-center gap-2">
              <CheckCircle2 size={20} className="text-success"/> Completed
            </h3>
            
            {tasks.filter(t => t.completed).length === 0 ? (
              <div className="card text-center py-8 text-muted border-dashed">
                <p>No tasks completed yet this week.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {tasks.filter(t => t.completed).map(task => (
                  <div key={task.id} className="card opacity-60 flex flex-col gap-3 transition-opacity hover:opacity-100">
                    <div className="flex items-center gap-3">
                      <button 
                        className="btn-icon p-0 text-success"
                        onClick={() => toggleTaskCompletion(task.id, task.completed)}
                      >
                        <CheckCircle2 size={24} />
                      </button>
                      <h4 className="text-lg m-0 flex-1 line-through">{task.displayCourseName}</h4>
                    </div>
                    {task.notes && (
                      <div className="text-sm text-muted bg-bg-primary p-3 rounded-lg border border-bg-tertiary">
                        {task.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          
        </div>
      )}
    </div>
  );
}
