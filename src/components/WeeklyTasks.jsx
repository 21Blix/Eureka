import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { CheckCircle2, Circle, BookOpen, PenLine, Plus, Sparkles, AlertCircle, Trash2, Eye, EyeOff } from 'lucide-react';

export default function WeeklyTasks() {
  const { currentUser } = useAuth();
  const { courses, tasks, loading, updateTask, addCustomTask, deleteTask } = useData();
  const [customTaskName, setCustomTaskName] = useState('');
  const [showBacklog, setShowBacklog] = useState(true);

  // Weekly bounds for current week
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const currentStartStr = currentStart.toISOString();

  // Selected week state (defaults to current week)
  const [selectedWeek, setSelectedWeek] = useState(currentStartStr);

  // Synchronize selectedWeek if a new week boundary starts
  useEffect(() => {
    setSelectedWeek(currentStartStr);
  }, [currentStartStr]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
        Loading your tasks...
      </div>
    );
  }

  // 1. Gather all unique weeks from the tasks list, ensuring the current week is always present
  const uniqueWeeks = Array.from(
    new Set([
      currentStartStr,
      ...tasks.map(t => t.weekStart).filter(Boolean)
    ])
  ).sort((a, b) => new Date(b) - new Date(a));

  // Determine dates for selected week
  const selectedStart = parseISO(selectedWeek);
  const selectedEnd = endOfWeek(selectedStart, { weekStartsOn: 1 });

  // 2. Build course map for details joining
  const coursesMap = {};
  courses.forEach(c => {
    coursesMap[c.id] = c;
  });

  const processTask = (task) => {
    const courseInfo = task.courseId ? coursesMap[task.courseId] : null;
    return {
      ...task,
      displayCourseName: courseInfo ? courseInfo.name : task.courseName,
      courseColor: courseInfo ? courseInfo.color || '#EF0107' : (task.isCustom ? '#6366f1' : '#EF0107')
    };
  };

  // 3. Filter active week tasks
  const activeTasks = tasks
    .filter(t => t.weekStart === selectedWeek)
    .map(processTask);

  // 4. Filter backlog tasks (tasks from previous weeks that are not completed)
  // Only show backlog when viewing the current week
  const backlogTasks = selectedWeek === currentStartStr
    ? tasks.filter(t => t.weekStart < currentStartStr && !t.completed).map(processTask)
    : [];

  // Toggle checkpoint
  async function toggleTaskCheckpoint(taskId, field, currentFieldValue) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const updatedFieldValue = !currentFieldValue;
    const updateData = { [field]: updatedFieldValue };

    const otherField = field === 'topicStudied' ? 'writtenToNotebook' : 'topicStudied';
    const otherFieldValue = task[otherField] || false;
    const isCompleted = updatedFieldValue && otherFieldValue;

    updateData.completed = isCompleted;
    if (isCompleted) updateData.completedAt = new Date().toISOString();

    await updateTask(taskId, updateData);
  }

  // Toggle completion
  async function toggleTaskCompletion(taskId, currentStatus) {
    const updateData = {
      completed: !currentStatus,
      completedAt: !currentStatus ? new Date().toISOString() : null,
      topicStudied: !currentStatus,
      writtenToNotebook: !currentStatus,
    };
    await updateTask(taskId, updateData);
  }

  // Save notes
  async function handleNotesBlur(taskId, notes) {
    await updateTask(taskId, { notes });
  }

  // Delete Task
  async function handleDeleteTask(taskId) {
    if (window.confirm('Are you sure you want to delete this task?')) {
      await deleteTask(taskId);
    }
  }

  // Add custom task
  async function handleAddCustomTask(e) {
    e.preventDefault();
    if (!customTaskName.trim()) return;
    try {
      await addCustomTask(customTaskName.trim());
      setCustomTaskName('');
    } catch (error) {
      console.error('Error adding custom task', error);
    }
  }

  const pendingTasks = activeTasks.filter(t => !t.completed);
  const completedTasks = activeTasks.filter(t => t.completed);
  
  // Stats should encompass both active week tasks and backlog tasks currently shown
  const totalDisplayTasks = activeTasks.length + (showBacklog ? backlogTasks.length : 0);
  const totalCompletedDisplayTasks = completedTasks.length;
  const completionRate = totalDisplayTasks > 0 ? Math.round((totalCompletedDisplayTasks / totalDisplayTasks) * 100) : 0;

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '2.25rem', marginBottom: '0.5rem', fontWeight: 700, letterSpacing: '-0.03em' }}>Weekly Tasks</h1>
          <p className="text-muted" style={{ fontSize: '1.05rem', fontWeight: 500 }}>
            {format(selectedStart, 'MMM do')} — {format(selectedEnd, 'MMM do, yyyy')}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {/* Week Selector Dropdown */}
          <div className="hover-lift" style={{
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--bg-tertiary)',
            borderRadius: 12, padding: '0.6rem 1rem 0.6rem 1.25rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
          }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontWeight: 500 }}>Week:</span>
            <select
              style={{
                border: 'none', background: 'transparent', color: 'var(--text-primary)',
                fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: '0.9rem',
                cursor: 'pointer', outline: 'none', minWidth: 170
              }}
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
            >
              {uniqueWeeks.map(wk => {
                const date = parseISO(wk);
                const label = wk === currentStartStr
                  ? `Week of ${format(date, 'MMM do')} (Current)`
                  : `Week of ${format(date, 'MMM do, yyyy')}`;
                return <option key={wk} value={wk}>{label}</option>;
              })}
            </select>
          </div>

          {/* Progress pill */}
          {totalDisplayTasks > 0 && (
            <div className="hover-lift" style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.6rem 1.25rem 0.6rem 0.75rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--bg-tertiary)',
              borderRadius: 999,
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}>
              <div style={{ position: 'relative', width: 36, height: 36 }}>
                <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="18" cy="18" r="14" fill="none" stroke="var(--bg-tertiary)" strokeWidth="3.5" />
                  <circle cx="18" cy="18" r="14" fill="none"
                    stroke="var(--success)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 14}`}
                    strokeDashoffset={`${2 * Math.PI * 14 * (1 - completionRate / 100)}`}
                    style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}
                  />
                </svg>
                <span style={{
                  position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-primary)'
                }}>{completionRate}%</span>
              </div>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                <strong style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>{totalCompletedDisplayTasks}</strong> / {totalDisplayTasks} done
              </span>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>

        {/* Add custom task */}
        {selectedWeek === currentStartStr && (
          <div className="card shadow-premium" style={{ padding: '1.25rem 1.5rem', borderRadius: 16 }}>
            <form onSubmit={handleAddCustomTask} style={{ display: 'flex', gap: '1rem', margin: 0 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Add a custom one-off task..."
                value={customTaskName}
                onChange={(e) => setCustomTaskName(e.target.value)}
                style={{ flex: 1, padding: '0.85rem 1.25rem', fontSize: '0.95rem', borderRadius: 10 }}
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '0 1.5rem', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.6rem', borderRadius: 10 }}>
                <Plus size={18} /> Add Task
              </button>
            </form>
          </div>
        )}

        {/* Backlog Section */}
        {selectedWeek === currentStartStr && backlogTasks.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <AlertCircle size={18} />
                Backlog · {backlogTasks.length}
              </h3>
              <button 
                onClick={() => setShowBacklog(!showBacklog)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem',
                  background: 'transparent', border: 'none', color: 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, fontFamily: "'Inter', sans-serif",
                  padding: '0.4rem 0.8rem', borderRadius: 6, transition: 'all 0.2s'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-tertiary)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
              >
                {showBacklog ? <><EyeOff size={16} /> Hide</> : <><Eye size={16} /> Show</>}
              </button>
            </div>
            
            {showBacklog && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {backlogTasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleCheckpoint={toggleTaskCheckpoint}
                    onNotesBlur={handleNotesBlur}
                    onDelete={handleDeleteTask}
                    isBacklog={true}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pending Tasks */}
        <div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Circle size={18} />
            Pending · {pendingTasks.length}
          </h3>

          {pendingTasks.length === 0 ? (
            <div className="card shadow-premium" style={{ textAlign: 'center', padding: '4rem 2rem', border: '1px dashed var(--bg-tertiary)', borderRadius: 16 }}>
              <Sparkles size={40} style={{ margin: '0 auto 1rem', color: 'var(--success)', opacity: 0.8 }} />
              <p style={{ color: 'var(--text-primary)', fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.25rem' }}>All caught up for this week!</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Enjoy your free time or get ahead on next week's material.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {pendingTasks.map(task => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggleCheckpoint={toggleTaskCheckpoint}
                  onNotesBlur={handleNotesBlur}
                  onDelete={handleDeleteTask}
                  isBacklog={false}
                />
              ))}
            </div>
          )}
        </div>

        {/* Completed Tasks */}
        {completedTasks.length > 0 && (
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <CheckCircle2 size={18} style={{ color: 'var(--success)' }} />
              Completed · {completedTasks.length}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {completedTasks.map(task => (
                <div
                  key={task.id}
                  className="card hover-lift"
                  style={{ opacity: 0.6, display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem 1.25rem', cursor: 'pointer', transition: 'all 0.2s', borderRadius: 12 }}
                  onClick={() => toggleTaskCompletion(task.id, task.completed)}
                  onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={e => e.currentTarget.style.opacity = '0.6'}
                >
                  <CheckCircle2 size={24} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '1rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {task.displayCourseName}
                    </p>
                    {task.notes && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {task.notes}
                      </p>
                    )}
                  </div>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', padding: '0.25rem', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                    title="Delete Task"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── TaskCard sub-component ──────────────────────────────────────────────────

function TaskCard({ task, onToggleCheckpoint, onNotesBlur, onDelete, isBacklog }) {
  const [localNotes, setLocalNotes] = useState(task.notes || '');

  // Keep local notes updated if task changes in context
  useEffect(() => {
    setLocalNotes(task.notes || '');
  }, [task.notes]);

  const bothDone = task.topicStudied && task.writtenToNotebook;

  return (
    <div
      className="card hover-lift"
      style={{
        padding: '1.5rem',
        borderLeft: `4px solid ${task.courseColor}`,
        borderRadius: 16,
        transition: 'all 0.25s ease',
        background: bothDone ? 'color-mix(in srgb, var(--bg-secondary) 95%, var(--success) 5%)' : 'var(--bg-secondary)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.04)'
      }}
    >
      {/* Top row: course name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.25rem' }}>
        <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: task.courseColor, flexShrink: 0, boxShadow: `0 0 8px ${task.courseColor}80` }} />
        <h4 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, flex: 1, letterSpacing: '-0.01em' }}>{task.displayCourseName}</h4>
        
        {isBacklog && (
          <span style={{
            fontSize: '0.75rem', fontWeight: 800, color: 'var(--danger)',
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
            padding: '0.2rem 0.65rem', borderRadius: 999, letterSpacing: '0.05em'
          }}>
            BACKLOG
          </span>
        )}

        {bothDone && (
          <span style={{
            fontSize: '0.75rem', fontWeight: 800, color: 'var(--success)',
            background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)',
            padding: '0.2rem 0.65rem', borderRadius: 999, letterSpacing: '0.05em'
          }}>
            COMPLETE
          </span>
        )}

        <button 
          onClick={() => onDelete(task.id)}
          style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', padding: '0.25rem', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: '0.5rem' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.background = 'color-mix(in srgb, var(--danger) 10%, transparent)'; }}
          onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.background = 'transparent'; }}
          title="Delete Task"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {/* Checkpoint buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem' }}>
        <CheckpointPill
          label="Topic Studied"
          icon={<BookOpen size={16} />}
          checked={task.topicStudied || false}
          onClick={() => onToggleCheckpoint(task.id, 'topicStudied', task.topicStudied || false)}
        />
        <CheckpointPill
          label="Written to Notebook"
          icon={<PenLine size={16} />}
          checked={task.writtenToNotebook || false}
          onClick={() => onToggleCheckpoint(task.id, 'writtenToNotebook', task.writtenToNotebook || false)}
        />
      </div>

      {/* Notes textarea */}
      <textarea
        className="form-input"
        placeholder="Add notes, topics, or assignments..."
        rows={2}
        value={localNotes}
        onChange={(e) => setLocalNotes(e.target.value)}
        onBlur={() => onNotesBlur(task.id, localNotes)}
        style={{
          resize: 'none',
          fontSize: '0.9rem',
          padding: '0.75rem 1rem',
          background: 'var(--bg-primary)',
          borderRadius: 10,
          marginBottom: 0,
          border: '1px solid var(--bg-tertiary)'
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
        gap: '0.75rem',
        padding: '0.75rem 1.25rem',
        borderRadius: 12,
        border: checked
          ? '1.5px solid rgba(34,197,94,0.4)'
          : '1.5px solid var(--bg-tertiary)',
        background: checked
          ? 'rgba(34,197,94,0.08)'
          : 'var(--bg-primary)',
        color: checked ? 'var(--success)' : 'var(--text-secondary)',
        cursor: 'pointer',
        fontFamily: "'Inter', sans-serif",
        fontSize: '0.9rem',
        fontWeight: 600,
        transition: 'all 0.2s ease',
        width: '100%',
        textAlign: 'left',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => {
        if (!checked) {
          e.currentTarget.style.borderColor = 'rgba(34,197,94,0.4)';
          e.currentTarget.style.background = 'rgba(34,197,94,0.05)';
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
        width: 20, height: 20, borderRadius: 6, flexShrink: 0,
        border: checked ? 'none' : '2px solid var(--bg-tertiary)',
        background: checked ? 'var(--success)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s ease',
      }}>
        {checked && (
          <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
            <path d="M1.5 5L4.5 8L10.5 1.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {icon}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}
