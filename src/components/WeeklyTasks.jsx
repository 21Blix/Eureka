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

  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const currentStartStr = currentStart.toISOString();
  const [selectedWeek, setSelectedWeek] = useState(currentStartStr);

  useEffect(() => { setSelectedWeek(currentStartStr); }, [currentStartStr]);

  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading your tasks...</div>;
  }

  const uniqueWeeks = Array.from(new Set([currentStartStr, ...tasks.map(t => t.weekStart).filter(Boolean)]))
    .sort((a, b) => new Date(b) - new Date(a));

  const selectedStart = parseISO(selectedWeek);
  const selectedEnd = endOfWeek(selectedStart, { weekStartsOn: 1 });

  const coursesMap = {};
  courses.forEach(c => { coursesMap[c.id] = c; });

  const processTask = task => {
    const ci = task.courseId ? coursesMap[task.courseId] : null;
    return {
      ...task,
      displayCourseName: ci ? ci.name : task.courseName,
      courseColor: ci ? (ci.color || '#EF0107') : (task.isCustom ? '#818cf8' : '#EF0107')
    };
  };

  const activeTasks = tasks.filter(t => t.weekStart === selectedWeek).map(processTask);
  const backlogTasks = selectedWeek === currentStartStr
    ? tasks.filter(t => t.weekStart < currentStartStr && !t.completed).map(processTask)
    : [];

  async function toggleTaskCheckpoint(taskId, field, currentVal) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    const updated = !currentVal;
    const other = field === 'topicStudied' ? task.writtenToNotebook : task.topicStudied;
    const done = updated && (other || false);
    await updateTask(taskId, {
      [field]: updated,
      completed: done,
      ...(done ? { completedAt: new Date().toISOString() } : {})
    });
  }

  async function toggleTaskCompletion(taskId, current) {
    await updateTask(taskId, {
      completed: !current,
      completedAt: !current ? new Date().toISOString() : null,
      topicStudied: !current,
      writtenToNotebook: !current,
    });
  }

  async function handleNotesBlur(taskId, notes) {
    await updateTask(taskId, { notes });
  }

  async function handleDeleteTask(taskId) {
    if (window.confirm('Delete this task?')) await deleteTask(taskId);
  }

  async function handleAddCustomTask(e) {
    e.preventDefault();
    if (!customTaskName.trim()) return;
    try { await addCustomTask(customTaskName.trim()); setCustomTaskName(''); }
    catch (err) { console.error(err); }
  }

  const pendingTasks = activeTasks.filter(t => !t.completed);
  const completedTasks = activeTasks.filter(t => t.completed);
  const totalAll = activeTasks.length + (showBacklog ? backlogTasks.length : 0);
  const totalDone = completedTasks.length;
  const pct = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1100, margin: '0 auto', paddingBottom: '3rem' }}>

      {/* Page header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
            Weekly Tasks
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '1rem' }}>
            {format(selectedStart, 'MMM d')} — {format(selectedEnd, 'MMM d, yyyy')}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Week selector */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '0.6rem',
            background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)',
            borderRadius: 10, padding: '0.55rem 0.9rem',
          }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>Week</span>
            <select
              value={selectedWeek}
              onChange={e => setSelectedWeek(e.target.value)}
              style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer', outline: 'none', minWidth: 160 }}
            >
              {uniqueWeeks.map(wk => {
                const d = parseISO(wk);
                return <option key={wk} value={wk}>{wk === currentStartStr ? `${format(d, 'MMM d')} (Current)` : format(d, 'MMM d, yyyy')}</option>;
              })}
            </select>
          </div>

          {/* Progress pill */}
          {totalAll > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.65rem',
              background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)',
              borderRadius: 10, padding: '0.55rem 1rem',
            }}>
              <svg width="28" height="28" viewBox="0 0 28 28" style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
                <circle cx="14" cy="14" r="10" fill="none" stroke="var(--bg-tertiary)" strokeWidth="3" />
                <circle cx="14" cy="14" r="10" fill="none" stroke="var(--success)" strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 10}`}
                  strokeDashoffset={`${2 * Math.PI * 10 * (1 - pct / 100)}`}
                  style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1)' }}
                />
              </svg>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                <strong style={{ color: 'var(--text-primary)' }}>{totalDone}</strong>/{totalAll} done · {pct}%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Add custom task */}
      {selectedWeek === currentStartStr && (
        <div className="db-panel" style={{ marginBottom: '1.5rem', minHeight: 'unset' }}>
          <form onSubmit={handleAddCustomTask} style={{ display: 'flex', gap: '0.75rem', margin: 0 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Add a one-off custom task..."
              value={customTaskName}
              onChange={e => setCustomTaskName(e.target.value)}
              style={{ flex: 1, padding: '0.7rem 1rem', fontSize: '0.95rem', borderRadius: 10 }}
            />
            <button type="submit"
              style={{
                padding: '0 1.25rem', borderRadius: 10, border: 'none',
                background: 'var(--text-primary)', color: 'var(--bg-primary)',
                fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: '0.9rem',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.45rem',
                whiteSpace: 'nowrap', transition: 'opacity 0.15s'
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <Plus size={16} /> Add Task
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

        {/* Backlog section */}
        {selectedWeek === currentStartStr && backlogTasks.length > 0 && (
          <div className="db-panel" style={{ minHeight: 'unset' }}>
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--danger)' }} />
                <span className="db-panel-title">Backlog · {backlogTasks.length}</span>
              </div>
              <button
                onClick={() => setShowBacklog(!showBacklog)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.4rem',
                  background: 'transparent', border: 'none',
                  color: 'var(--text-secondary)', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 700, fontFamily: "'Inter', sans-serif",
                  padding: '0.3rem 0.6rem', borderRadius: 6, transition: 'all 0.15s'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-primary)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
              >
                {showBacklog ? <><EyeOff size={13} /> Hide</> : <><Eye size={13} /> Show</>}
              </button>
            </div>

            {showBacklog && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {backlogTasks.map(task => (
                  <TaskCard key={task.id} task={task} isBacklog
                    onToggleCheckpoint={toggleTaskCheckpoint}
                    onNotesBlur={handleNotesBlur}
                    onDelete={handleDeleteTask}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pending tasks */}
        <div className="db-panel" style={{ minHeight: 'unset' }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--warning)' }} />
              <span className="db-panel-title">Pending · {pendingTasks.length}</span>
            </div>
          </div>

          {pendingTasks.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', border: '2px dashed var(--bg-tertiary)', borderRadius: 12 }}>
              <Sparkles size={36} style={{ color: 'var(--success)', opacity: 0.7 }} />
              <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>All caught up!</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>No pending tasks this week.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingTasks.map(task => (
                <TaskCard key={task.id} task={task} isBacklog={false}
                  onToggleCheckpoint={toggleTaskCheckpoint}
                  onNotesBlur={handleNotesBlur}
                  onDelete={handleDeleteTask}
                />
              ))}
            </div>
          )}
        </div>

        {/* Completed tasks */}
        {completedTasks.length > 0 && (
          <div className="db-panel" style={{ minHeight: 'unset' }}>
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                <span className="db-panel-title">Completed · {completedTasks.length}</span>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.6rem' }}>
              {completedTasks.map(task => (
                <div key={task.id}
                  onClick={() => toggleTaskCompletion(task.id, task.completed)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.75rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: 10, background: 'var(--bg-primary)',
                    border: '1px solid var(--bg-tertiary)',
                    opacity: 0.6, cursor: 'pointer',
                    transition: 'opacity 0.2s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={e => e.currentTarget.style.opacity = '0.6'}
                >
                  <CheckCircle2 size={20} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {task.displayCourseName}
                    </p>
                    {task.notes && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '0.15rem' }}>{task.notes}</p>
                    )}
                  </div>
                  <button onClick={e => { e.stopPropagation(); handleDeleteTask(task.id); }}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', padding: '0.2rem', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', flexShrink: 0, transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                    title="Delete"
                  >
                    <Trash2 size={14} />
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

// ── TaskCard ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onToggleCheckpoint, onNotesBlur, onDelete, isBacklog }) {
  const [localNotes, setLocalNotes] = useState(task.notes || '');
  const [noteStatus, setNoteStatus] = useState('idle');
  useEffect(() => { setLocalNotes(task.notes || ''); }, [task.notes]);

  async function saveNotes() {
    if (noteStatus === 'saving' || localNotes === (task.notes ?? '')) return;
    setNoteStatus('saving');
    try {
      await onNotesBlur(task.id, localNotes);
      setNoteStatus('idle');
    } catch {
      setNoteStatus('error');
    }
  }

  const done = task.topicStudied && task.writtenToNotebook;

  return (
    <div style={{
      padding: '1.1rem 1.25rem',
      borderRadius: 12,
      background: done ? 'color-mix(in srgb, var(--bg-primary) 92%, var(--success) 8%)' : 'var(--bg-primary)',
      border: `1px solid ${done ? 'color-mix(in srgb, var(--success) 20%, var(--bg-tertiary))' : 'var(--bg-tertiary)'}`,
      borderLeft: `4px solid ${task.courseColor}`,
      transition: 'all 0.25s ease',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
        <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: task.courseColor, flexShrink: 0, boxShadow: `0 0 6px ${task.courseColor}80` }} />
        <h4 style={{ fontFamily: "'Outfit', sans-serif", fontSize: '1rem', fontWeight: 700, margin: 0, flex: 1, letterSpacing: '-0.01em', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {task.displayCourseName}
        </h4>

        {isBacklog && (
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--danger)', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', padding: '0.15rem 0.55rem', borderRadius: 999, letterSpacing: '0.05em', flexShrink: 0 }}>
            BACKLOG
          </span>
        )}
        {done && (
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--success)', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', padding: '0.15rem 0.55rem', borderRadius: 999, letterSpacing: '0.05em', flexShrink: 0 }}>
            COMPLETE
          </span>
        )}

        <button onClick={() => onDelete(task.id)} title="Delete task"
          style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', padding: '0.2rem', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', flexShrink: 0, transition: 'color 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* Checkpoints */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', marginBottom: '0.85rem' }}>
        <CheckpointPill label="Topic Studied" icon={<BookOpen size={15} />}
          checked={task.topicStudied || false}
          onClick={() => onToggleCheckpoint(task.id, 'topicStudied', task.topicStudied || false)}
        />
        <CheckpointPill label="Written to Notebook" icon={<PenLine size={15} />}
          checked={task.writtenToNotebook || false}
          onClick={() => onToggleCheckpoint(task.id, 'writtenToNotebook', task.writtenToNotebook || false)}
        />
      </div>

      {/* Notes */}
      <textarea
        className="form-input"
        placeholder="Add notes, topics, or assignments..."
        rows={2}
        value={localNotes}
        readOnly={noteStatus === 'saving'}
        onChange={e => { setLocalNotes(e.target.value); setNoteStatus('idle'); }}
        onBlur={saveNotes}
        style={{ resize: 'none', fontSize: '0.88rem', padding: '0.65rem 0.9rem', background: 'var(--bg-secondary)', borderRadius: 8, marginBottom: 0, border: '1px solid var(--bg-tertiary)', width: '100%' }}
      />
      {noteStatus === 'error' && <p role="alert">Couldn’t save notes. <button onClick={saveNotes}>Retry</button></p>}
    </div>
  );
}

function CheckpointPill({ label, icon, checked, onClick }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: '0.6rem',
        padding: '0.6rem 0.9rem', borderRadius: 10, width: '100%', textAlign: 'left',
        border: checked ? '1px solid rgba(34,197,94,0.35)' : hovered ? '1px solid rgba(34,197,94,0.25)' : '1px solid var(--bg-tertiary)',
        background: checked ? 'rgba(34,197,94,0.08)' : hovered ? 'rgba(34,197,94,0.04)' : 'var(--bg-secondary)',
        color: checked ? 'var(--success)' : hovered ? 'var(--text-primary)' : 'var(--text-secondary)',
        cursor: 'pointer', fontFamily: "'Inter', sans-serif", fontSize: '0.85rem', fontWeight: 600,
        transition: 'all 0.18s ease',
      }}
    >
      <span style={{
        width: 18, height: 18, borderRadius: 5, flexShrink: 0,
        border: checked ? 'none' : '2px solid var(--bg-tertiary)',
        background: checked ? 'var(--success)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.18s',
      }}>
        {checked && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
            <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {icon}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}
