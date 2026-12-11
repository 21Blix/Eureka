import React, { useState, useEffect } from 'react';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import { Plus, Trash2, Clock, Calendar as CalendarIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Assign a subtle dot color to each day
const DAY_COLORS = {
  Monday:    'var(--accent-primary)',
  Tuesday:   '#818cf8',
  Wednesday: '#f59e0b',
  Thursday:  '#22c55e',
  Friday:    '#06b6d4',
  Saturday:  '#f472b6',
  Sunday:    '#a78bfa',
};

export default function Timetable() {
  const { courses, timetable, loading, addTimetableItem, deleteTimetableItem, error, retry } = usePlanningScreen('timetable');

  const [newSchedule, setNewSchedule] = useState({
    courseId: '', day: 'Monday', startTime: '09:00', endTime: '10:00'
  });

  useEffect(() => {
    if (courses.length > 0 && !newSchedule.courseId) {
      setNewSchedule(prev => ({ ...prev, courseId: courses[0].id }));
    }
  }, [courses, newSchedule.courseId]);

  async function handleAddSchedule(e) {
    e.preventDefault();
    if (!newSchedule.courseId) { alert('Please select a course first.'); return; }
    try {
      await addTimetableItem({
        courseId: newSchedule.courseId,
        day: newSchedule.day,
        startTime: newSchedule.startTime,
        endTime: newSchedule.endTime
      });
    } catch (err) { console.error(err); alert('Couldn’t add this timetable entry. Check that the course is available and retry.'); }
  }

  async function handleDeleteSchedule(id) {
    try { await deleteTimetableItem(id); }
    catch (err) { console.error(err); }
  }

  const processedSchedules = timetable.map(slot => {
    const c = courses.find(c => c.id === slot.courseId);
    return { ...slot, courseName: c?.name ?? (slot.name || 'Unknown'), color: c?.color ?? (slot.color || '#808080') };
  });

  const grouped = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = processedSchedules.filter(s => s.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    return acc;
  }, {});

  const activeDays = DAYS_OF_WEEK.filter(d => grouped[d].length > 0);

  if (error) return <PlanningError retry={retry} />;
  return (
    <div className="animate-fade-in" style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* Page header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
          Timetable
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '1rem' }}>Manage your weekly class schedule</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '1.5rem', alignItems: 'start' }}>

        {/* ── Add Schedule Panel ── */}
        <div className="db-panel" style={{ position: 'sticky', top: '1.5rem' }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">Add Class</span>
            </div>
          </div>

          {courses.length === 0 && !loading ? (
            <div style={{ padding: '1.25rem', borderRadius: 12, background: 'color-mix(in srgb, var(--warning) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--warning) 25%, transparent)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--warning)' }}>You need to create a course first.</p>
              <Link to="/courses" style={{ padding: '0.55rem 1rem', borderRadius: 8, background: 'var(--warning)', color: '#fff', fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: '0.85rem', textDecoration: 'none', textAlign: 'center' }}>
                Go to Courses
              </Link>
            </div>
          ) : (
            <form onSubmit={handleAddSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Field label="Course">
                <select
                  className="form-select"
                  value={newSchedule.courseId}
                  onChange={e => setNewSchedule({ ...newSchedule, courseId: e.target.value })}
                  required
                  style={{ padding: '0.75rem 1rem', borderRadius: 10, fontSize: '0.92rem' }}
                >
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>

              <Field label="Day">
                <select
                  className="form-select"
                  value={newSchedule.day}
                  onChange={e => setNewSchedule({ ...newSchedule, day: e.target.value })}
                  style={{ padding: '0.75rem 1rem', borderRadius: 10, fontSize: '0.92rem' }}
                >
                  {DAYS_OF_WEEK.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <Field label="Start">
                  <input type="time" className="form-input" value={newSchedule.startTime}
                    onChange={e => setNewSchedule({ ...newSchedule, startTime: e.target.value })}
                    required style={{ padding: '0.75rem 0.8rem', borderRadius: 10, fontSize: '0.92rem' }} />
                </Field>
                <Field label="End">
                  <input type="time" className="form-input" value={newSchedule.endTime}
                    onChange={e => setNewSchedule({ ...newSchedule, endTime: e.target.value })}
                    required style={{ padding: '0.75rem 0.8rem', borderRadius: 10, fontSize: '0.92rem' }} />
                </Field>
              </div>

              <button type="submit" disabled={courses.length === 0}
                style={{
                  padding: '0.8rem', borderRadius: 10, border: 'none',
                  background: 'var(--text-primary)', color: 'var(--bg-primary)',
                  fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: '0.9rem',
                  cursor: courses.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: courses.length === 0 ? 0.5 : 1,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  transition: 'opacity 0.15s'
                }}
                onMouseEnter={e => { if (courses.length > 0) e.currentTarget.style.opacity = '0.85'; }}
                onMouseLeave={e => { if (courses.length > 0) e.currentTarget.style.opacity = '1'; }}
              >
                <Plus size={17} /> Save Schedule
              </button>
            </form>
          )}
        </div>

        {/* ── Schedule Grid ── */}
        <div className="db-panel" style={{ minHeight: 340 }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#818cf8' }} />
              <span className="db-panel-title">Weekly Schedule</span>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {processedSchedules.length} {processedSchedules.length === 1 ? 'class' : 'classes'}
            </span>
          </div>

          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading schedule...</div>
          ) : processedSchedules.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', gap: '0.75rem', color: 'var(--text-secondary)' }}>
              <CalendarIcon size={40} style={{ opacity: 0.2 }} />
              <p style={{ fontWeight: 600 }}>No classes scheduled yet</p>
              <p style={{ fontSize: '0.85rem' }}>Add a class using the panel on the left.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {activeDays.map(day => (
                <div key={day}>
                  {/* Day label */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: DAY_COLORS[day], flexShrink: 0 }} />
                    <span style={{ fontFamily: "'Outfit', sans-serif", fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-secondary)' }}>{day}</span>
                    <div style={{ flex: 1, height: 1, background: 'var(--bg-tertiary)' }} />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{grouped[day].length} class{grouped[day].length !== 1 ? 'es' : ''}</span>
                  </div>

                  {/* Class rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {grouped[day].map(schedule => (
                      <div key={schedule.id} style={{
                        display: 'flex', alignItems: 'center', gap: '0.85rem',
                        padding: '0.75rem 1rem',
                        borderRadius: 10,
                        background: 'var(--bg-primary)',
                        border: '1px solid var(--bg-tertiary)',
                        borderLeft: `4px solid ${schedule.color}`,
                        transition: 'all 0.18s',
                      }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {schedule.courseName}
                          </p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 500 }}>
                            <Clock size={12} />
                            {schedule.startTime} — {schedule.endTime}
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteSchedule(schedule.id)}
                          title="Remove class"
                          style={{
                            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                            border: '1px solid var(--bg-tertiary)', background: 'transparent',
                            color: 'var(--text-secondary)', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'color-mix(in srgb, var(--danger) 10%, transparent)'; e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--danger) 30%, transparent)'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--bg-tertiary)'; }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</label>
      {children}
    </div>
  );
}
