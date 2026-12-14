import React, { useState, useEffect } from 'react';
import { studyWeek } from '../context/retry-safe';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { format, endOfWeek, parseISO, addWeeks } from 'date-fns';
import {
  CheckCircle2,
  BookOpen,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Check,
} from 'lucide-react';
import PageHeader from './PageHeader';
import StateCard from './StateCard';
import ConfirmModal from './ConfirmModal';

export default function WeeklyTasks() {
  const [customTaskName, setCustomTaskName] = useState('');
  const [progressError, setProgressError] = useState(false);
  const [showBacklog, setShowBacklog] = useState(true);
  const [pageCount, setPageCount] = useState(1);
  const [chosenWeek, setChosenWeek] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const {
    courses, tasks, loading, error, retry, more, today: currentStartStr, week: selectedWeek,
    updateTaskNotes, setTaskProgress, addCustomTask, deleteTask,
  } = usePlanningScreen('tasks', chosenWeek, showBacklog ? pageCount : 0);

  if (error) return <PlanningError retry={retry} />;
  if (loading) {
    return (
      <div className="page-shell">
        <StateCard variant="loading" title="Loading weekly tasks…" />
      </div>
    );
  }

  const selectedStart = parseISO(selectedWeek);
  const selectedEnd = endOfWeek(selectedStart, { weekStartsOn: 1 });

  const coursesMap = {};
  courses.forEach(c => { coursesMap[c.id] = c; });

  const processTask = task => {
    const ci = task.courseId ? coursesMap[task.courseId] : null;
    return {
      ...task,
      displayCourseName: ci ? ci.name : task.courseName,
      courseColor: ci ? (ci.color || '#EF0107') : (task.isCustom ? '#2563EB' : '#EF0107'),
    };
  };

  const activeTasks = tasks.filter(t => t.weekStart === selectedWeek).map(processTask);
  const backlogTasks = selectedWeek === currentStartStr
    ? tasks.filter(t => t.weekStart < currentStartStr && !t.completed).map(processTask)
    : [];

  function shiftWeek(delta) {
    const shifted = format(addWeeks(selectedStart, delta), 'yyyy-MM-dd');
    setChosenWeek(shifted === currentStartStr ? null : shifted);
    setPageCount(1);
  }

  async function toggleProgress(taskId, field, currentValue) {
    setProgressError(false);
    try {
      await setTaskProgress(taskId, field, !currentValue);
    } catch (err) {
      console.error('Could not update task progress:', err);
      setProgressError(true);
    }
  }

  async function confirmDeleteTask() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await deleteTask(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleAddCustomTask(e) {
    e.preventDefault();
    if (!customTaskName.trim()) return;
    try {
      await addCustomTask(customTaskName.trim());
      setCustomTaskName('');
    } catch (err) {
      console.error(err);
    }
  }

  const pendingTasks = activeTasks.filter(t => !t.completed);
  const completedTasks = activeTasks.filter(t => t.completed);
  const totalAll = activeTasks.length + (showBacklog ? backlogTasks.length : 0);
  const totalDone = completedTasks.length;
  const pct = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;

  return (
    <div className="animate-fade-in page-shell" style={{ paddingBottom: '2rem' }}>
      <PageHeader
        title="Weekly Tasks"
        subtitle={`${format(selectedStart, 'MMM d')} — ${format(selectedEnd, 'MMM d, yyyy')}`}
        actions={
          <>
            {/* Week selector bar */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap',
              background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)',
              borderRadius: 'var(--radius-item)', padding: '0.35rem 0.55rem',
            }}>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => shiftWeek(-1)}
                title="Previous week"
                aria-label="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <input
                aria-label="Week containing date"
                type="date"
                className="form-input"
                value={selectedWeek}
                onChange={event => {
                  if (!event.target.value) return;
                  const week = studyWeek(new Date(event.target.value + 'T12:00:00Z'));
                  setChosenWeek(week === currentStartStr ? null : week);
                  setPageCount(1);
                }}
                style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.84rem' }}
              />
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => shiftWeek(1)}
                title="Next week"
                aria-label="Next week"
              >
                <ChevronRight size={16} />
              </button>
              {chosenWeek && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => { setChosenWeek(null); setPageCount(1); }}
                >
                  Today
                </button>
              )}
            </div>

            {/* Progress pill */}
            {totalAll > 0 && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)',
                borderRadius: 'var(--radius-item)', padding: '0.45rem 0.9rem',
              }}>
                <svg width="26" height="26" viewBox="0 0 28 28" style={{ transform: 'rotate(-90deg)', flexShrink: 0 }} aria-hidden="true">
                  <circle cx="14" cy="14" r="10" fill="none" stroke="var(--bg-tertiary)" strokeWidth="3" />
                  <circle
                    cx="14" cy="14" r="10" fill="none" stroke="var(--success)" strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 10}`}
                    strokeDashoffset={`${2 * Math.PI * 10 * (1 - pct / 100)}`}
                    style={{ transition: 'stroke-dashoffset 0.7s ease' }}
                  />
                </svg>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>{totalDone}</strong>/{totalAll} done · {pct}%
                </span>
              </div>
            )}
          </>
        }
      />

      {progressError && (
        <div className="status-banner status-banner-error" role="alert">
          <span>Couldn’t confirm the task update. Reconnect and refresh to check its progress.</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProgressError(false)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Add custom task */}
      {selectedWeek === currentStartStr && (
        <div className="db-panel" style={{ marginBottom: '1.5rem', minHeight: 'unset' }}>
          <form onSubmit={handleAddCustomTask} style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', margin: 0 }}>
            <input
              type="text"
              aria-label="New custom task"
              className="form-input"
              placeholder="Add a one-off custom task (e.g. Submit lab report)…"
              value={customTaskName}
              onChange={e => setCustomTaskName(e.target.value)}
              style={{ flex: '1 1 220px' }}
            />
            <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
              <Plus size={16} /> Add Task
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Backlog section */}
        {selectedWeek === currentStartStr && (!showBacklog || backlogTasks.length > 0 || more) && (
          <div className="db-panel" style={{ minHeight: 'unset' }}>
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--danger)' }} />
                <span className="db-panel-title">Backlog {showBacklog && ('· ' + backlogTasks.length + (more ? '+' : ''))}</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowBacklog(!showBacklog)}
              >
                {showBacklog ? <><EyeOff size={13} /> Hide</> : <><Eye size={13} /> Show</>}
              </button>
            </div>

            {showBacklog && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {backlogTasks.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    isBacklog
                    onToggleCheckpoint={toggleProgress}
                    onNotesBlur={updateTaskNotes}
                    onDelete={() => setDeleteTarget(task)}
                  />
                ))}
                {more && (
                  <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.25rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setPageCount(n => n + 1)}
                    >
                      Load more backlog
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pending tasks */}
        <div className="db-panel" style={{ minHeight: 'unset' }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--warning)' }} />
              <span className="db-panel-title">Pending · {pendingTasks.length}</span>
            </div>
          </div>

          {pendingTasks.length === 0 ? (
            <StateCard
              variant="empty"
              compact
              icon={<Sparkles size={22} style={{ color: 'var(--success-text)' }} />}
              title="All caught up!"
              message="No pending tasks for this week."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingTasks.map(task => (
                <TaskCard
                  key={task.id}
                  task={task}
                  isBacklog={false}
                  onToggleCheckpoint={toggleProgress}
                  onNotesBlur={updateTaskNotes}
                  onDelete={() => setDeleteTarget(task)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Completed tasks */}
        {completedTasks.length > 0 && (
          <div className="db-panel" style={{ minHeight: 'unset' }}>
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                <span className="db-panel-title">Completed · {completedTasks.length}</span>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.65rem' }}>
              {completedTasks.map(task => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.7rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: 'var(--radius-item)',
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--bg-tertiary)',
                  }}
                >
                  <CheckCircle2 size={18} style={{ color: 'var(--success-text)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {task.displayCourseName}
                    </p>
                    {task.notes && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '0.12rem' }}>
                        {task.notes}
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleProgress(task.id, 'completed', task.completed)}
                      title="Restore to pending"
                      aria-label={`Restore ${task.displayCourseName}`}
                      style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem' }}
                    >
                      <RotateCcw size={12} /> Restore
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      style={{ width: 28, height: 28 }}
                      onClick={() => setDeleteTarget(task)}
                      title="Delete task"
                      aria-label={`Delete ${task.displayCourseName}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete task?"
        message={deleteTarget ? `Remove “${deleteTarget.displayCourseName}” from your weekly tasks?` : ''}
        confirmLabel="Delete Task"
        busy={deleteBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteTask}
      />
    </div>
  );
}

// ── TaskCard ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onToggleCheckpoint, onNotesBlur, onDelete, isBacklog }) {
  const [localNotes, setLocalNotes] = useState(task.notes || '');
  const [noteStatus, setNoteStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'

  useEffect(() => {
    setLocalNotes(task.notes || '');
  }, [task.notes]);

  async function saveNotes() {
    if (noteStatus === 'saving' || localNotes === (task.notes ?? '')) return;
    setNoteStatus('saving');
    try {
      await onNotesBlur(task.id, localNotes);
      setNoteStatus('saved');
      setTimeout(() => setNoteStatus(s => (s === 'saved' ? 'idle' : s)), 2500);
    } catch {
      setNoteStatus('error');
    }
  }

  const done = task.completed || (task.topicStudied && task.writtenToNotebook);

  return (
    <div style={{
      padding: '1rem 1.15rem',
      borderRadius: 'var(--radius-item)',
      background: done ? 'color-mix(in srgb, var(--bg-primary) 92%, var(--success) 8%)' : 'var(--bg-primary)',
      border: `1px solid ${done ? 'color-mix(in srgb, var(--success) 25%, var(--bg-tertiary))' : 'var(--bg-tertiary)'}`,
      borderLeft: `4px solid ${task.courseColor}`,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
        <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: task.courseColor, flexShrink: 0 }} />
        <h4 style={{ fontFamily: "'Outfit', sans-serif", fontSize: '0.98rem', fontWeight: 700, margin: 0, flex: 1, letterSpacing: '-0.01em', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {task.displayCourseName}
        </h4>

        {task.isCustom && (
          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)', padding: '0.12rem 0.5rem', borderRadius: 999, flexShrink: 0 }}>
            CUSTOM
          </span>
        )}
        {isBacklog && (
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--danger)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)', padding: '0.12rem 0.5rem', borderRadius: 999, letterSpacing: '0.04em', flexShrink: 0 }}>
            BACKLOG
          </span>
        )}
        {done && (
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--success-text)', background: 'color-mix(in srgb, var(--success) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--success) 25%, transparent)', padding: '0.12rem 0.5rem', borderRadius: 999, letterSpacing: '0.04em', flexShrink: 0 }}>
            COMPLETE
          </span>
        )}

        <button
          type="button"
          className="icon-btn icon-btn-danger"
          style={{ width: 28, height: 28 }}
          onClick={onDelete}
          title="Delete task"
          aria-label={`Delete ${task.displayCourseName}`}
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Checkpoints: single completion toggle for custom tasks, 2 course checkpoints for course tasks */}
      {task.isCustom ? (
        <div style={{ marginBottom: '0.75rem' }}>
          <CheckpointPill
            label="Mark task complete"
            icon={<CheckCircle2 size={15} />}
            checked={!!task.completed}
            onClick={() => onToggleCheckpoint(task.id, 'completed', !!task.completed)}
          />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.55rem', marginBottom: '0.75rem' }}>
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
      )}

      {/* Notes */}
      <textarea
        aria-label={`Notes for ${task.displayCourseName}`}
        className="form-input"
        placeholder="Add notes, topics, or assignments…"
        rows={2}
        value={localNotes}
        readOnly={noteStatus === 'saving'}
        onChange={e => { setLocalNotes(e.target.value); setNoteStatus('idle'); }}
        onBlur={saveNotes}
        style={{ resize: 'vertical', fontSize: '0.86rem', padding: '0.55rem 0.8rem', background: 'var(--bg-secondary)' }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 20, marginTop: '0.3rem' }}>
        {noteStatus === 'saving' && (
          <span role="status" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Saving notes…</span>
        )}
        {noteStatus === 'saved' && (
          <span role="status" style={{ fontSize: '0.75rem', color: 'var(--success-text)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
            <Check size={12} /> Saved
          </span>
        )}
        {noteStatus === 'error' && (
          <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--danger)' }}>
            <span>Couldn’t save notes.</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={saveNotes}>
              Retry
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CheckpointPill({ label, icon, checked, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={checked}
      className="btn"
      style={{
        justifyContent: 'flex-start',
        width: '100%',
        padding: '0.55rem 0.85rem',
        borderRadius: 'var(--radius-control)',
        border: checked ? '1px solid color-mix(in srgb, var(--success) 40%, transparent)' : '1px solid var(--bg-tertiary)',
        background: checked ? 'color-mix(in srgb, var(--success) 10%, var(--bg-secondary))' : 'var(--bg-secondary)',
        color: checked ? 'var(--success-text)' : 'var(--text-secondary)',
        fontSize: '0.84rem',
        fontWeight: 600,
      }}
    >
      <span style={{
        width: 17, height: 17, borderRadius: 5, flexShrink: 0,
        border: checked ? 'none' : '2px solid var(--bg-tertiary)',
        background: checked ? 'var(--success)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {checked && (
          <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden="true">
            <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {icon}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}
