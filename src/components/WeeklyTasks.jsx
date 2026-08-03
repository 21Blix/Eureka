import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, Timestamp } from 'firebase/firestore';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { CheckCircle2, Circle, BookOpen, PenLine, Plus, Sparkles } from 'lucide-react';

export default function WeeklyTasks() {
  const { currentUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customTaskName, setCustomTaskName] = useState('');

  // Weekly bounds
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const currentEnd = endOfWeek(new Date(), { weekStartsOn: 1 });

  useEffect(() => {
    generateAndFetchTasks();
  }, [currentUser]);

  async function generateAndFetchTasks() {
    setLoading(true);
    try {
      const coursesQ = query(collection(db, 'courses'), where('userId', '==', currentUser.uid));
      const coursesSnap = await getDocs(coursesQ);
      const coursesMap = {};
      const coursesToGenerate = [];

      coursesSnap.forEach(doc => {
        const data = doc.data();
        coursesMap[doc.id] = data;
        if (data.generateTasks !== false) {
          coursesToGenerate.push({ id: doc.id, name: data.name, color: data.color || '#EF0107' });
        }
      });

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
            : data.courseName,
          courseColor: data.courseId && coursesMap[data.courseId]
            ? coursesMap[data.courseId].color || '#EF0107'
            : '#EF0107'
        });
      });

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
        const updatedTasksSnap = await getDocs(tasksQ);
        const finalTasks = [];
        updatedTasksSnap.forEach(d => {
          const data = d.data();
          finalTasks.push({
            id: d.id,
            ...data,
            displayCourseName: data.courseId && coursesMap[data.courseId]
              ? coursesMap[data.courseId].name
              : data.courseName,
            courseColor: data.courseId && coursesMap[data.courseId]
              ? coursesMap[data.courseId].color || '#EF0107'
              : '#EF0107'
          });
        });
        setTasks(finalTasks);
      } else {
        setTasks(loadedTasks);
      }
    } catch (error) {
      console.error('Error managing weekly tasks: ', error);
    }
    setLoading(false);
  }

  async function toggleTaskCheckpoint(taskId, field, currentFieldValue) {
    try {
      const task = tasks.find(t => t.id === taskId);
      const updatedFieldValue = !currentFieldValue;
      const updateData = { [field]: updatedFieldValue };

      const otherField = field === 'topicStudied' ? 'writtenToNotebook' : 'topicStudied';
      const otherFieldValue = task[otherField] || false;
      const isCompleted = updatedFieldValue && otherFieldValue;

      updateData.completed = isCompleted;
      if (isCompleted) updateData.completedAt = Timestamp.now();

      await updateDoc(doc(db, 'tasks', taskId), updateData);
      setTasks(tasks.map(t => t.id === taskId ? { ...t, ...updateData } : t));
    } catch (error) {
      console.error('Error updating task: ', error);
    }
  }

  async function toggleTaskCompletion(taskId, currentStatus) {
    try {
      const updateData = {
        completed: !currentStatus,
        completedAt: !currentStatus ? Timestamp.now() : null,
        topicStudied: !currentStatus,
        writtenToNotebook: !currentStatus,
      };
      await updateDoc(doc(db, 'tasks', taskId), updateData);
      setTasks(tasks.map(t => t.id === taskId ? { ...t, ...updateData } : t));
    } catch (error) {
      console.error('Error updating task: ', error);
    }
  }

  async function updateNotes(taskId, notes) {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { notes });
    } catch (error) {
      console.error('Error updating notes: ', error);
    }
  }

  const handleNotesChange = (taskId, value) => {
    setTasks(tasks.map(t => t.id === taskId ? { ...t, notes: value } : t));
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
        courseName: customTaskName,
        displayCourseName: customTaskName,
        courseColor: '#6366f1',
        weekStart: currentStart.toISOString(),
        completed: false, topicStudied: false, writtenToNotebook: false, notes: '', isCustom: true
      }]);
      setCustomTaskName('');
    } catch (error) {
      console.error('Error adding custom task', error);
    }
  }

  const pendingTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);
  const completionRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>Weekly Study Tasks</h1>
          <p className="text-muted">
            {format(currentStart, 'MMM do')} — {format(currentEnd, 'MMM do, yyyy')}
          </p>
        </div>

        {/* Progress pill */}
        {tasks.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            padding: '0.5rem 1rem',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--bg-tertiary)',
            borderRadius: 999,
          }}>
            <div style={{ position: 'relative', width: 36, height: 36 }}>
              <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="18" cy="18" r="14" fill="none" stroke="var(--bg-tertiary)" strokeWidth="3" />
                <circle cx="18" cy="18" r="14" fill="none"
                  stroke="var(--success)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 14}`}
                  strokeDashoffset={`${2 * Math.PI * 14 * (1 - completionRate / 100)}`}
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <span style={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-primary)'
              }}>{completionRate}%</span>
            </div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>{completedTasks.length}</strong> / {tasks.length} done
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          Loading your tasks...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

          {/* Add custom task */}
          <div className="card" style={{ padding: '1rem 1.25rem' }}>
            <form onSubmit={handleAddCustomTask} style={{ display: 'flex', gap: '0.75rem', margin: 0 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Add a custom one-off task..."
                value={customTaskName}
                onChange={(e) => setCustomTaskName(e.target.value)}
                style={{ flex: 1, padding: '0.65rem 1rem' }}
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem 1.25rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Plus size={16} /> Add Task
              </button>
            </form>
          </div>

          {/* Pending Tasks */}
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <Circle size={16} />
              Pending · {pendingTasks.length}
            </h3>

            {pendingTasks.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--bg-tertiary)' }}>
                <Sparkles size={32} style={{ margin: '0 auto 0.75rem', color: 'var(--success)', opacity: 0.7 }} />
                <p style={{ color: 'var(--text-secondary)' }}>All caught up for this week!</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {pendingTasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleCheckpoint={toggleTaskCheckpoint}
                    onNotesChange={handleNotesChange}
                    onNotesBlur={updateNotes}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Completed Tasks */}
          {completedTasks.length > 0 && (
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />
                Completed · {completedTasks.length}
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                {completedTasks.map(task => (
                  <div
                    key={task.id}
                    className="card"
                    style={{ opacity: 0.55, display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.875rem 1.25rem', cursor: 'pointer', transition: 'opacity 0.2s' }}
                    onClick={() => toggleTaskCompletion(task.id, task.completed)}
                    onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '0.55'}
                  >
                    <CheckCircle2 size={20} style={{ color: 'var(--success)', flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {task.displayCourseName}
                      </p>
                      {task.notes && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {task.notes}
                        </p>
                      )}
                    </div>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: task.courseColor, flexShrink: 0 }} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── TaskCard sub-component ──────────────────────────────────────────────────

function TaskCard({ task, onToggleCheckpoint, onNotesChange, onNotesBlur }) {
  const bothDone = task.topicStudied && task.writtenToNotebook;

  return (
    <div
      className="card"
      style={{
        padding: '1.25rem 1.5rem',
        borderLeft: `3px solid ${task.courseColor}`,
        transition: 'all 0.2s ease',
        background: bothDone ? 'color-mix(in srgb, var(--bg-secondary) 95%, var(--success) 5%)' : 'var(--bg-secondary)',
      }}
    >
      {/* Top row: course name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: task.courseColor, flexShrink: 0 }} />
        <h4 style={{ fontSize: '1rem', fontWeight: 600, margin: 0, flex: 1 }}>{task.displayCourseName}</h4>
        {bothDone && (
          <span style={{
            fontSize: '0.7rem', fontWeight: 600, color: 'var(--success)',
            background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.25)',
            padding: '0.15rem 0.6rem', borderRadius: 999, letterSpacing: '0.04em'
          }}>
            COMPLETE
          </span>
        )}
      </div>

      {/* Checkpoint buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
        <CheckpointPill
          label="Topic Studied"
          icon={<BookOpen size={15} />}
          checked={task.topicStudied || false}
          onClick={() => onToggleCheckpoint(task.id, 'topicStudied', task.topicStudied || false)}
        />
        <CheckpointPill
          label="Written to Notebook"
          icon={<PenLine size={15} />}
          checked={task.writtenToNotebook || false}
          onClick={() => onToggleCheckpoint(task.id, 'writtenToNotebook', task.writtenToNotebook || false)}
        />
      </div>

      {/* Notes textarea */}
      <textarea
        className="form-input"
        placeholder="Add notes, topics, or assignments..."
        rows={2}
        value={task.notes || ''}
        onChange={(e) => onNotesChange(task.id, e.target.value)}
        onBlur={(e) => onNotesBlur(task.id, e.target.value)}
        style={{
          resize: 'none',
          fontSize: '0.85rem',
          padding: '0.65rem 0.875rem',
          background: 'var(--bg-primary)',
          borderRadius: 8,
          marginBottom: 0,
        }}
      />
    </div>
  );
}

function CheckpointPill({ label, icon, checked, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.6rem',
        padding: '0.6rem 1rem',
        borderRadius: 10,
        border: checked
          ? '1.5px solid rgba(34,197,94,0.4)'
          : '1.5px solid var(--bg-tertiary)',
        background: checked
          ? 'rgba(34,197,94,0.08)'
          : 'var(--bg-primary)',
        color: checked ? 'var(--success)' : 'var(--text-secondary)',
        cursor: 'pointer',
        fontFamily: "'Inter', sans-serif",
        fontSize: '0.82rem',
        fontWeight: 500,
        transition: 'all 0.18s ease',
        width: '100%',
        textAlign: 'left',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => {
        if (!checked) {
          e.currentTarget.style.borderColor = 'rgba(34,197,94,0.3)';
          e.currentTarget.style.background = 'rgba(34,197,94,0.04)';
          e.currentTarget.style.color = 'var(--text-primary)';
        }
      }}
      onMouseLeave={e => {
        if (!checked) {
          e.currentTarget.style.borderColor = 'var(--bg-tertiary)';
          e.currentTarget.style.background = 'var(--bg-primary)';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }
      }}
    >
      {/* Checkbox indicator */}
      <span style={{
        width: 18, height: 18, borderRadius: 5, flexShrink: 0,
        border: checked ? 'none' : '1.5px solid var(--bg-tertiary)',
        background: checked ? 'var(--success)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.18s ease',
      }}>
        {checked && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path d="M1 4l2.5 2.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {icon}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}
