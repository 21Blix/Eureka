import React, { useState } from 'react';
import { useData, usePlanningScreen, PlanningError } from '../context/DataContext';
import { BookOpen, Plus, Trash2, Edit2, AlertTriangle, Save, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import CourseSemesters from './CourseSemesters';
import PageHeader from './PageHeader';
import StateCard from './StateCard';
import ConfirmModal from './ConfirmModal';

const COURSE_SWATCHES = [
  { name: 'Eureka Red', hex: '#EF0107' },
  { name: 'Ocean Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Rose', hex: '#EC4899' },
  { name: 'Teal', hex: '#14B8A6' },
];

export default function Courses() {
  const { semester } = useData();
  return <CoursesScreen key={semester?.id ?? 'legacy'} semester={semester} />;
}

function CoursesScreen({ semester }) {
  const { courses, loading, addCourse, updateCourse, deleteCourse, wipeOldData, error, retry } = usePlanningScreen('courses');
  const [view, setView] = useState('active');

  const [newCourse, setNewCourse] = useState({ name: '', color: COURSE_SWATCHES[0].hex, generateTasks: true });
  const [editingId, setEditingId] = useState(null);
  const [editCourse, setEditCourse] = useState({});
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'error' | 'success', message: string }
  const [confirmState, setConfirmState] = useState(null); // { type: 'delete' | 'wipe', id?: string, name?: string }
  const [confirmBusy, setConfirmBusy] = useState(false);

  async function handleAddCourse(e) {
    e.preventDefault();
    if (!newCourse.name.trim()) return;
    setStatusBanner(null);
    try {
      await addCourse({ name: newCourse.name.trim(), color: newCourse.color, generateTasks: newCourse.generateTasks });
      const nextColor = COURSE_SWATCHES[(courses.length + 1) % COURSE_SWATCHES.length].hex;
      setNewCourse({ ...newCourse, name: '', color: nextColor });
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', message: 'Couldn’t create this course. Please try again.' });
    }
  }

  async function runConfirmedAction() {
    if (!confirmState) return;
    setConfirmBusy(true);
    setStatusBanner(null);
    try {
      if (confirmState.type === 'delete') {
        await deleteCourse(confirmState.id);
      } else if (confirmState.type === 'wipe') {
        const scope = semester ? ` in “${semester.name}”` : ' in your current planner';
        await wipeOldData();
        setStatusBanner({ type: 'success', message: `Timetable entries and tasks${scope} were reset.` });
      }
      setConfirmState(null);
    } catch (err) {
      console.error(err);
      if (confirmState.type === 'delete') {
        setStatusBanner({ type: 'error', message: 'Course deletion did not finish. Retry Delete to remove the remaining items.' });
      } else {
        setStatusBanner({ type: 'error', message: 'Failed to wipe planner data. Please try again.' });
      }
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  }

  function startEditing(course) {
    setEditingId(course.id);
    setEditCourse({ ...course });
  }

  async function saveEdit() {
    if (!editCourse.name?.trim()) return;
    setStatusBanner(null);
    try {
      await updateCourse(editingId, {
        name: editCourse.name.trim(),
        color: editCourse.color,
        generateTasks: editCourse.generateTasks,
      });
      setEditingId(null);
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', message: 'Couldn’t save course changes. Please try again.' });
    }
  }

  if (error) return <PlanningError retry={retry} />;

  const scopeLabel = semester ? ` in “${semester.name}”` : ' in your current planner';

  return (
    <div className="animate-fade-in page-shell">
      <PageHeader
        title="Courses"
        subtitle="Create and organise your subjects"
        actions={
          <Link to="/presets" className="btn btn-secondary btn-sm">
            <Share2 size={14} /> Share / Import Preset
          </Link>
        }
      />

      {statusBanner && (
        <div
          className={`status-banner ${statusBanner.type === 'error' ? 'status-banner-error' : 'status-banner-success'}`}
          role={statusBanner.type === 'error' ? 'alert' : 'status'}
        >
          <span>{statusBanner.message}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setStatusBanner(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <CourseSemesters semester={semester} view={view} onView={setView} />

      {view === 'active' && (
        <>
          <div className="split-layout">
            {/* ── Add Course Panel ── */}
            <div className="db-panel">
              <div className="db-panel-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
                  <span className="db-panel-title">New Course</span>
                </div>
              </div>

              <form onSubmit={handleAddCourse} style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
                <div>
                  <label htmlFor="new-course-name" className="form-label">Course name</label>
                  <input
                    id="new-course-name"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Advanced Mathematics"
                    value={newCourse.name}
                    onChange={e => setNewCourse({ ...newCourse, name: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <span className="form-label">Theme colour</span>
                  <div className="color-swatch-row" style={{ marginBottom: '0.6rem' }}>
                    {COURSE_SWATCHES.map(swatch => (
                      <button
                        key={swatch.hex}
                        type="button"
                        aria-label={`Select ${swatch.name}`}
                        title={swatch.name}
                        className={`color-swatch ${newCourse.color.toLowerCase() === swatch.hex.toLowerCase() ? 'selected' : ''}`}
                        style={{ backgroundColor: swatch.hex }}
                        onClick={() => setNewCourse({ ...newCourse, color: swatch.hex })}
                      />
                    ))}
                  </div>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.7rem',
                    padding: '0.5rem 0.75rem', background: 'var(--bg-primary)',
                    border: '1px solid var(--bg-tertiary)', borderRadius: 'var(--radius-control)',
                  }}>
                    <input
                      aria-label="Custom course colour"
                      type="color"
                      value={newCourse.color}
                      onChange={e => setNewCourse({ ...newCourse, color: e.target.value })}
                      style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {newCourse.color}
                    </span>
                  </div>
                </div>

                <label style={{
                  display: 'flex', alignItems: 'center', gap: '0.7rem',
                  padding: '0.65rem 0.85rem', background: 'var(--bg-primary)',
                  border: '1px solid var(--bg-tertiary)', borderRadius: 'var(--radius-control)', cursor: 'pointer',
                }}>
                  <input
                    type="checkbox"
                    checked={newCourse.generateTasks}
                    onChange={e => setNewCourse({ ...newCourse, generateTasks: e.target.checked })}
                    style={{ width: 16, height: 16, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '0.86rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                    Auto-generate weekly tasks
                  </span>
                </label>

                <button type="submit" className="btn btn-primary w-full" style={{ padding: '0.75rem' }}>
                  <Plus size={16} /> Create Course
                </button>
              </form>
            </div>

            {/* ── Course List Panel ── */}
            <div className="db-panel">
              <div className="db-panel-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                  <span className="db-panel-title">Your Courses ({courses.length})</span>
                </div>
              </div>

              {loading ? (
                <StateCard variant="loading" title="Loading courses…" compact />
              ) : courses.length === 0 ? (
                <StateCard
                  variant="empty"
                  compact
                  icon={<BookOpen size={22} />}
                  title="No courses yet"
                  message="Use the New Course form to add your first subject."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  {courses.map(course => (
                    <div key={course.id} style={{
                      display: 'flex', alignItems: 'center', gap: '0.9rem',
                      padding: '0.85rem 1rem',
                      borderRadius: 'var(--radius-item)',
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--bg-tertiary)',
                      borderLeft: `4px solid ${course.color}`,
                    }}>
                      {editingId === course.id ? (
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                            <input
                              type="text"
                              className="form-input"
                              aria-label="Edit course name"
                              value={editCourse.name}
                              onChange={e => setEditCourse({ ...editCourse, name: e.target.value })}
                              style={{ flex: 1, padding: '0.5rem 0.75rem' }}
                            />
                            <input
                              type="color"
                              aria-label="Edit course colour"
                              value={editCourse.color}
                              onChange={e => setEditCourse({ ...editCourse, color: e.target.value })}
                              style={{ width: 34, height: 34, padding: 0, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer' }}
                            />
                          </div>
                          <div className="color-swatch-row">
                            {COURSE_SWATCHES.map(swatch => (
                              <button
                                key={swatch.hex}
                                type="button"
                                aria-label={`Select ${swatch.name}`}
                                className={`color-swatch ${editCourse.color?.toLowerCase() === swatch.hex.toLowerCase() ? 'selected' : ''}`}
                                style={{ backgroundColor: swatch.hex, width: 22, height: 22 }}
                                onClick={() => setEditCourse({ ...editCourse, color: swatch.hex })}
                              />
                            ))}
                          </div>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={editCourse.generateTasks}
                              onChange={e => setEditCourse({ ...editCourse, generateTasks: e.target.checked })}
                              style={{ width: 15, height: 15, accentColor: 'var(--accent-primary)' }}
                            />
                            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                              Auto-generate weekly tasks
                            </span>
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>
                              Cancel
                            </button>
                            <button type="button" className="btn btn-success btn-sm" onClick={saveEdit}>
                              <Save size={13} /> Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)', marginBottom: '0.18rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {course.name}
                            </p>
                            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                              {course.deleting ? 'Deletion pending · retry Delete' : course.generateTasks !== false ? 'Weekly tasks enabled' : 'Weekly tasks disabled'}
                            </p>
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => startEditing(course)}
                              title="Edit course"
                              aria-label={`Edit ${course.name}`}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              onClick={() => setConfirmState({ type: 'delete', id: course.id, name: course.name })}
                              title="Delete course"
                              aria-label={`Delete ${course.name}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Danger Zone (tucked safely below course management) ── */}
          <section
            className="db-panel"
            aria-label="Danger Zone"
            style={{
              marginTop: '1.75rem',
              minHeight: 'unset',
              borderColor: 'color-mix(in srgb, var(--danger) 25%, var(--bg-tertiary))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.25rem' }}>
                  <AlertTriangle size={16} /> Danger Zone
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Permanently clear all timetable entries and weekly tasks{scopeLabel}. Your courses remain intact.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmState({ type: 'wipe' })}
              >
                <AlertTriangle size={14} /> Wipe Planner Data{semester ? ` · ${semester.name}` : ''}
              </button>
            </div>
          </section>
        </>
      )}

      <ConfirmModal
        open={!!confirmState}
        title={confirmState?.type === 'delete' ? `Delete “${confirmState.name}”?` : 'Wipe timetable & tasks?'}
        message={
          confirmState?.type === 'delete'
            ? 'This will also remove its timetable entries and weekly tasks. This action cannot be undone.'
            : `Permanently delete all timetable entries and weekly tasks${scopeLabel}? Fresh tasks for the current week will be regenerated for enabled courses.`
        }
        confirmLabel={confirmState?.type === 'delete' ? 'Delete Course' : 'Wipe Data'}
        busy={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={runConfirmedAction}
      />
    </div>
  );
}
