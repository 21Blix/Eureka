import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { CheckCircle2, Circle, BookOpen, PenLine, Plus, Sparkles, AlertCircle } from 'lucide-react';

export default function WeeklyTasks() {
  const { currentUser } = useAuth();
  const { courses, tasks, loading, updateTask, addCustomTask } = useData();
  const [customTaskName, setCustomTaskName] = useState('');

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
  const totalDisplayTasks = activeTasks.length + backlogTasks.length;
  const totalCompletedDisplayTasks = completedTasks.length;
  const completionRate = totalDisplayTasks > 0 ? Math.round((totalCompletedDisplayTasks / totalDisplayTasks) * 100) : 0;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>Weekly Study Tasks</h1>
          <p className="text-muted">
            {format(selectedStart, 'MMM do')} — {format(selectedEnd, 'MMM do, yyyy')}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {/* Week Selector Dropdown */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--bg-tertiary)',
            borderRadius: 10, padding: '0.4rem 0.75rem 0.4rem 1rem'
          }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Week:</span>
            <select
              style={{
                border: 'none', background: 'transparent', color: 'var(--text-primary)',
                fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: '0.85rem',
                cursor: 'pointer', outline: 'none', minWidth: 160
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
                <strong style={{ color: 'var(--text-primary)' }}>{totalCompletedDisplayTasks}</strong> / {totalDisplayTasks} done
              </span>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

        {/* Add custom task */}
        {selectedWeek === currentStartStr && (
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
        )}

        {/* Backlog Section */}
        {selectedWeek === currentStartStr && backlogTasks.length > 0 && (
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <AlertCircle size={16} />
              Backlog from Previous Weeks · {backlogTasks.length}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {backlogTasks.map(task => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggleCheckpoint={toggleTaskCheckpoint}
                  onNotesBlur={handleNotesBlur}
                  isBacklog={true}
                />
              ))}
            </div>
          </div>
        )}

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
                  onNotesBlur={handleNotesBlur}
                  isBacklog={false}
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
    </div>
  );
}

// ─── TaskCard sub-component ──────────────────────────────────────────────────

function TaskCard({ task, onToggleCheckpoint, onNotesBlur, isBacklog }) {
  const [localNotes, setLocalNotes] = useState(task.notes || '');

  // Keep local notes updated if task changes in context
  useEffect(() => {
    setLocalNotes(task.notes || '');
  }, [task.notes]);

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
        
        {isBacklog && (
          <span style={{
            fontSize: '0.7rem', fontWeight: 700, color: 'var(--danger)',
            background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)',
            padding: '0.15rem 0.6rem', borderRadius: 999, letterSpacing: '0.04em', marginRight: '0.5rem'
          }}>
            BACKLOG
          </span>
        )}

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
        value={localNotes}
        onChange={(e) => setLocalNotes(e.target.value)}
        onBlur={() => onNotesBlur(task.id, localNotes)}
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
