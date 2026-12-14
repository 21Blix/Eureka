import React, { useState, useEffect } from 'react';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { Plus, Trash2, Edit2, Save, Clock, Calendar as CalendarIcon, LayoutGrid, List } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from './PageHeader';
import StateCard from './StateCard';
import ConfirmModal from './ConfirmModal';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
};

const DAY_COLORS = {
  Monday:    'var(--accent-primary)',
  Tuesday:   '#2563EB',
  Wednesday: '#F59E0B',
  Thursday:  '#10B981',
  Friday:    '#06B6D4',
  Saturday:  '#EC4899',
  Sunday:    '#8B5CF6',
};

function findOverlap(schedules, candidate, ignoreId = null) {
  return schedules.find(slot => {
    if (slot.id === ignoreId || slot.day !== candidate.day) return false;
    return candidate.startTime < slot.endTime && candidate.endTime > slot.startTime;
  });
}

export default function Timetable() {
  const { courses, timetable, loading, addTimetableItem, updateTimetableItem, deleteTimetableItem, error, retry } = usePlanningScreen('timetable');

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [newSchedule, setNewSchedule] = useState({
    courseId: '', day: 'Monday', startTime: '09:00', endTime: '10:00'
  });
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editSlot, setEditSlot] = useState(null);
  const [editError, setEditError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (courses.length > 0 && !newSchedule.courseId) {
      setNewSchedule(prev => ({ ...prev, courseId: courses[0].id }));
    }
  }, [courses, newSchedule.courseId]);

  const processedSchedules = timetable.map(slot => {
    const c = courses.find(course => course.id === slot.courseId);
    return {
      ...slot,
      courseName: c?.name ?? (slot.name || 'Unknown'),
      color: c?.color ?? (slot.color || '#6b7280'),
    };
  });

  const grouped = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = processedSchedules
      .filter(s => s.day === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return acc;
  }, {});

  const activeDays = DAYS_OF_WEEK.filter(d => grouped[d].length > 0);

  const overlappingWithNew =
    newSchedule.startTime && newSchedule.endTime && newSchedule.endTime > newSchedule.startTime
      ? findOverlap(processedSchedules, newSchedule)
      : null;

  async function handleAddSchedule(e) {
    e.preventDefault();
    setFormError('');
    if (!newSchedule.courseId) {
      setFormError('Please select a course first.');
      return;
    }
    if (newSchedule.endTime <= newSchedule.startTime) {
      setFormError('End time must be after start time.');
      return;
    }
    try {
      await addTimetableItem({
        courseId: newSchedule.courseId,
        day: newSchedule.day,
        startTime: newSchedule.startTime,
        endTime: newSchedule.endTime,
      });
    } catch (err) {
      console.error(err);
      setFormError('Couldn’t add this class. Check that the course is available and try again.');
    }
  }

  function startEditing(slot) {
    setEditingId(slot.id);
    setEditSlot({
      courseId: slot.courseId,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
    setEditError('');
  }

  async function handleSaveEdit() {
    if (!editSlot) return;
    setEditError('');
    if (editSlot.endTime <= editSlot.startTime) {
      setEditError('End time must be after start time.');
      return;
    }
    try {
      await updateTimetableItem(editingId, editSlot);
      setEditingId(null);
      setEditSlot(null);
    } catch (err) {
      console.error(err);
      setEditError('Couldn’t update this class. Please retry.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await deleteTimetableItem(deleteTarget.id);
      if (editingId === deleteTarget.id) {
        setEditingId(null);
        setEditSlot(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleteBusy(false);
    }
  }

  if (error) return <PlanningError retry={retry} />;

  return (
    <div className="animate-fade-in page-shell">
      <PageHeader
        title="Timetable"
        subtitle="Manage your weekly class schedule"
        actions={
          <div style={{ display: 'inline-flex', gap: '0.35rem', background: 'var(--bg-secondary)', border: '1px solid var(--bg-tertiary)', borderRadius: 'var(--radius-control)', padding: '0.2rem' }} role="group" aria-label="Schedule view">
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'grid' ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} /> Week Grid
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'list' ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <List size={14} /> Day List
            </button>
          </div>
        }
      />

      <div className="split-layout">
        {/* ── Add Schedule Panel ── */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">Add Class</span>
            </div>
          </div>

          {courses.length === 0 && !loading ? (
            <div style={{
              padding: '1.15rem', borderRadius: 'var(--radius-item)',
              background: 'color-mix(in srgb, var(--warning) 10%, var(--bg-primary))',
              border: '1px solid color-mix(in srgb, var(--warning) 30%, transparent)',
              display: 'flex', flexDirection: 'column', gap: '0.75rem',
            }}>
              <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--warning-text)' }}>
                You need to create a course first, or import a preset.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <Link to="/courses" className="btn btn-warning btn-sm w-full">
                  Go to Courses
                </Link>
                <Link to="/presets" className="btn btn-secondary btn-sm w-full">
                  Import a Preset
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAddSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {formError && (
                <div className="status-banner status-banner-error" role="alert" style={{ marginBottom: 0 }}>
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="tt-course" className="form-label">Course</label>
                <select
                  id="tt-course"
                  className="form-select"
                  value={newSchedule.courseId}
                  onChange={e => setNewSchedule({ ...newSchedule, courseId: e.target.value })}
                  required
                >
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label htmlFor="tt-day" className="form-label">Day</label>
                <select
                  id="tt-day"
                  className="form-select"
                  value={newSchedule.day}
                  onChange={e => setNewSchedule({ ...newSchedule, day: e.target.value })}
                >
                  {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem' }}>
                <div>
                  <label htmlFor="tt-start" className="form-label">Start</label>
                  <input
                    id="tt-start"
                    type="time"
                    className="form-input"
                    value={newSchedule.startTime}
                    onChange={e => { setFormError(''); setNewSchedule({ ...newSchedule, startTime: e.target.value }); }}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="tt-end" className="form-label">End</label>
                  <input
                    id="tt-end"
                    type="time"
                    className="form-input"
                    value={newSchedule.endTime}
                    onChange={e => { setFormError(''); setNewSchedule({ ...newSchedule, endTime: e.target.value }); }}
                    required
                  />
                </div>
              </div>

              {overlappingWithNew && (
                <div className="status-banner status-banner-warning" role="status" style={{ marginBottom: 0, fontSize: '0.8rem' }}>
                  <span>
                    Overlaps with <strong>{overlappingWithNew.courseName}</strong> ({overlappingWithNew.startTime}–{overlappingWithNew.endTime}).
                  </span>
                </div>
              )}

              <button type="submit" disabled={courses.length === 0} className="btn btn-primary w-full" style={{ padding: '0.75rem' }}>
                <Plus size={16} /> Save Schedule
              </button>
            </form>
          )}
        </div>

        {/* ── Weekly Schedule Panel ── */}
        <div className="db-panel">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">Weekly Schedule</span>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {processedSchedules.length} {processedSchedules.length === 1 ? 'class' : 'classes'}
            </span>
          </div>

          {loading ? (
            <StateCard variant="loading" title="Loading schedule…" compact />
          ) : processedSchedules.length === 0 ? (
            <StateCard
              variant="empty"
              compact
              icon={<CalendarIcon size={22} />}
              title="No classes scheduled yet"
              message="Use the Add Class form to build your weekly timetable."
            />
          ) : viewMode === 'grid' ? (
            <div className="timetable-grid-scroll">
              <div className="timetable-week-grid">
                {DAYS_OF_WEEK.map(day => (
                  <div key={day} className="timetable-day-col">
                    <div className="timetable-day-col-header">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: DAY_COLORS[day] }} />
                        {SHORT_DAYS[day]}
                      </span>
                      <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>{grouped[day].length}</span>
                    </div>
                    {grouped[day].length === 0 ? (
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.74rem', color: 'var(--text-secondary)', opacity: 0.65 }}>
                        Free
                      </div>
                    ) : (
                      grouped[day].map(slot => (
                        <div
                          key={slot.id}
                          className="timetable-slot-chip"
                          style={{ borderLeft: `3px solid ${slot.color}` }}
                        >
                          <div style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-primary)', lineHeight: 1.25, overflowWrap: 'anywhere' }}>
                            {slot.courseName}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={11} /> {slot.startTime}–{slot.endTime}
                          </div>
                          <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.2rem' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ width: 24, height: 24 }}
                              onClick={() => { setViewMode('list'); startEditing(slot); }}
                              title="Edit class"
                              aria-label={`Edit ${slot.courseName}`}
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              style={{ width: 24, height: 24 }}
                              onClick={() => setDeleteTarget(slot)}
                              title="Remove class"
                              aria-label={`Remove ${slot.courseName}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
              {activeDays.map(day => (
                <div key={day}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: DAY_COLORS[day], flexShrink: 0 }} />
                    <span style={{ fontFamily: "'Outfit', sans-serif", fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-secondary)' }}>
                      {day}
                    </span>
                    <div style={{ flex: 1, height: 1, background: 'var(--bg-tertiary)' }} />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {grouped[day].length} {grouped[day].length === 1 ? 'class' : 'classes'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {grouped[day].map(schedule => (
                      <div key={schedule.id} style={{
                        display: 'flex', alignItems: 'center', gap: '0.85rem',
                        padding: '0.75rem 0.95rem',
                        borderRadius: 'var(--radius-item)',
                        background: 'var(--bg-primary)',
                        border: '1px solid var(--bg-tertiary)',
                        borderLeft: `4px solid ${schedule.color}`,
                      }}>
                        {editingId === schedule.id && editSlot ? (
                          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            {editError && (
                              <p role="alert" style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{editError}</p>
                            )}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.5rem' }}>
                              <select
                                className="form-select"
                                aria-label="Edit course"
                                value={editSlot.courseId}
                                onChange={e => setEditSlot({ ...editSlot, courseId: e.target.value })}
                                style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                              >
                                {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                              </select>
                              <select
                                className="form-select"
                                aria-label="Edit day"
                                value={editSlot.day}
                                onChange={e => setEditSlot({ ...editSlot, day: e.target.value })}
                                style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                              >
                                {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                              </select>
                              <input
                                type="time"
                                className="form-input"
                                aria-label="Edit start time"
                                value={editSlot.startTime}
                                onChange={e => setEditSlot({ ...editSlot, startTime: e.target.value })}
                                style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                              />
                              <input
                                type="time"
                                className="form-input"
                                aria-label="Edit end time"
                                value={editSlot.endTime}
                                onChange={e => setEditSlot({ ...editSlot, endTime: e.target.value })}
                                style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                              />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem' }}>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditingId(null); setEditSlot(null); }}>
                                Cancel
                              </button>
                              <button type="button" className="btn btn-success btn-sm" onClick={handleSaveEdit}>
                                <Save size={13} /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '0.18rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {schedule.courseName}
                              </p>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 500 }}>
                                <Clock size={12} />
                                {schedule.startTime} — {schedule.endTime}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => startEditing(schedule)}
                                title="Edit class"
                                aria-label={`Edit ${schedule.courseName}`}
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-danger"
                                onClick={() => setDeleteTarget(schedule)}
                                title="Remove class"
                                aria-label={`Remove ${schedule.courseName}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Remove class from timetable?"
        message={deleteTarget ? `Remove ${deleteTarget.courseName} (${deleteTarget.day}, ${deleteTarget.startTime}–${deleteTarget.endTime}) from your weekly schedule?` : ''}
        confirmLabel="Remove Class"
        busy={deleteBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
