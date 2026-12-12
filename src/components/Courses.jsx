import React, { useState } from 'react';
import { useData, usePlanningScreen, PlanningError } from '../context/DataContext';
import { BookOpen, Plus, Trash2, Edit2, AlertTriangle, Save } from 'lucide-react';
import CourseSemesters from './CourseSemesters';

export default function Courses() {
  const { semester } = useData();
  return <CoursesScreen key={semester?.id ?? 'legacy'} semester={semester} />;
}

function CoursesScreen({ semester }) {
  const { courses, loading, addCourse, updateCourse, deleteCourse, wipeOldData, error, retry } = usePlanningScreen('courses');
  const [view, setView] = useState('active');

  const [newCourse, setNewCourse] = useState({ name: '', color: '#EF0107', generateTasks: true });
  const [editingId, setEditingId] = useState(null);
  const [editCourse, setEditCourse] = useState({});

  async function handleAddCourse(e) {
    e.preventDefault();
    if (!newCourse.name.trim()) return;
    try {
      await addCourse({ name: newCourse.name.trim(), color: newCourse.color, generateTasks: newCourse.generateTasks });
      setNewCourse({ ...newCourse, name: '' });
    } catch (err) { console.error(err); }
  }

  async function handleDeleteCourse(id) {
    if (!window.confirm('Delete this course? This will also remove its timetable entries and tasks.')) return;
    try { await deleteCourse(id); } catch (err) {
      console.error(err);
      alert('Course deletion did not finish. Retry Delete to remove the remaining items.');
    }
  }

  function startEditing(course) { setEditingId(course.id); setEditCourse({ ...course }); }

  async function saveEdit() {
    if (!editCourse.name?.trim()) return;
    try {
      await updateCourse(editingId, { name: editCourse.name.trim(), color: editCourse.color, generateTasks: editCourse.generateTasks });
      setEditingId(null);
    } catch (err) { console.error(err); }
  }

  async function handleWipeOldData() {
    const scope = semester ? ` in “${semester.name}”` : ' in your current planner';
    if (!window.confirm(`Permanently delete all timetable entries and weekly tasks${scope}?`)) return;
    try { await wipeOldData(); alert(`Timetable entries and tasks${scope} were deleted.`); }
    catch (err) { console.error(err); alert('Failed to wipe data.'); }
  }

  if (error) return <PlanningError retry={retry} />;
  return (
    <div className="animate-fade-in" style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* Page header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontFamily: "'Outfit', sans-serif", fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
            Courses
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '1rem' }}>Create and organise your subjects</p>
        </div>

        {view === 'active' && <button
          onClick={handleWipeOldData}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.6rem 1.1rem', borderRadius: 10,
            background: 'color-mix(in srgb, var(--danger) 8%, transparent)',
            border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)',
            color: 'var(--danger)', fontFamily: "'Inter', sans-serif",
            fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
            transition: 'all 0.18s'
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = 'var(--danger)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'color-mix(in srgb, var(--danger) 8%, transparent)'; e.currentTarget.style.color = 'var(--danger)'; e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--danger) 25%, transparent)'; }}
        >
          <AlertTriangle size={15} /> Wipe Old Data{semester ? ` · ${semester.name}` : ''}
        </button>}
      </div>

      <CourseSemesters semester={semester} view={view} onView={setView} />
      {view === 'active' && <div className="active-course-grid">

        {/* ── Add Course Panel ── */}
        <div className="db-panel" style={{ position: 'sticky', top: '1.5rem' }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">New Course</span>
            </div>
          </div>

          <form onSubmit={handleAddCourse} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            {/* Name */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Course Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Advanced Mathematics"
                value={newCourse.name}
                onChange={e => setNewCourse({ ...newCourse, name: e.target.value })}
                required
                style={{ padding: '0.75rem 1rem', borderRadius: 10, fontSize: '0.95rem' }}
              />
            </div>

            {/* Color */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Theme Colour</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', borderRadius: 10 }}>
                <input
                  type="color"
                  value={newCourse.color}
                  onChange={e => setNewCourse({ ...newCourse, color: e.target.value })}
                  style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer' }}
                />
                <span style={{ fontFamily: "'Inter', sans-serif", fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{newCourse.color}</span>
              </div>
            </div>

            {/* Auto-tasks toggle */}
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', background: 'var(--bg-primary)', border: '1px solid var(--bg-tertiary)', borderRadius: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newCourse.generateTasks}
                onChange={e => setNewCourse({ ...newCourse, generateTasks: e.target.checked })}
                style={{ width: 16, height: 16, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Auto-generate weekly tasks</span>
            </label>

            <button
              type="submit"
              style={{
                padding: '0.8rem', borderRadius: 10, border: 'none',
                background: 'var(--text-primary)', color: 'var(--bg-primary)',
                fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: '0.9rem',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                transition: 'opacity 0.15s'
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <Plus size={17} /> Create Course
            </button>
          </form>
        </div>

        {/* ── Course List Panel ── */}
        <div className="db-panel" style={{ minHeight: 340 }}>
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
              <span className="db-panel-title">Your Courses ({courses.length})</span>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
          ) : courses.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', gap: '0.75rem', color: 'var(--text-secondary)' }}>
              <BookOpen size={40} style={{ opacity: 0.2 }} />
              <p style={{ fontWeight: 600 }}>No courses yet</p>
              <p style={{ fontSize: '0.85rem' }}>Add your first course using the panel on the left.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {courses.map(course => (
                <div key={course.id} style={{
                  display: 'flex', alignItems: 'center', gap: '1rem',
                  padding: '0.9rem 1rem',
                  borderRadius: 12,
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--bg-tertiary)',
                  borderLeft: `4px solid ${course.color}`,
                  transition: 'all 0.18s',
                }}>
                  {editingId === course.id ? (
                    /* ── Inline edit mode ── */
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="form-input"
                          value={editCourse.name}
                          onChange={e => setEditCourse({ ...editCourse, name: e.target.value })}
                          style={{ flex: 1, padding: '0.55rem 0.85rem', borderRadius: 8, fontSize: '0.95rem' }}
                        />
                        <input
                          type="color"
                          value={editCourse.color}
                          onChange={e => setEditCourse({ ...editCourse, color: e.target.value })}
                          style={{ width: 36, height: 36, padding: 0, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer' }}
                        />
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={editCourse.generateTasks}
                          onChange={e => setEditCourse({ ...editCourse, generateTasks: e.target.checked })}
                          style={{ width: 15, height: 15, accentColor: 'var(--accent-primary)' }}
                        />
                        <span style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Auto-generate weekly tasks</span>
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button onClick={() => setEditingId(null)} title="Cancel"
                          style={{ padding: '0.45rem 0.85rem', borderRadius: 8, border: '1px solid var(--bg-tertiary)', background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', fontFamily: "'Inter', sans-serif" }}>
                          Cancel
                        </button>
                        <button onClick={saveEdit} title="Save"
                          style={{ padding: '0.45rem 0.85rem', borderRadius: 8, border: '1px solid rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.08)', color: 'var(--success)', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', fontFamily: "'Inter', sans-serif", display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Save size={13} /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ── View mode ── */
                    <>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {course.name}
                        </p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                          {course.deleting ? 'Deletion pending · retry Delete' : course.generateTasks !== false ? '✦ Tasks enabled' : '— Tasks disabled'}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                        <IconBtn onClick={() => startEditing(course)} title="Edit">
                          <Edit2 size={15} />
                        </IconBtn>
                        <IconBtn onClick={() => handleDeleteCourse(course.id)} title="Delete" danger>
                          <Trash2 size={15} />
                        </IconBtn>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

      </div>}
    </div>
  );
}

function IconBtn({ onClick, title, danger = false, children }) {
  const [hovered, setHovered] = React.useState(false);
  return (
    <button
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: 32, height: 32, borderRadius: 8,
        border: hovered && danger ? '1px solid color-mix(in srgb, var(--danger) 30%, transparent)' : '1px solid var(--bg-tertiary)',
        background: hovered ? (danger ? 'color-mix(in srgb, var(--danger) 10%, transparent)' : 'var(--bg-tertiary)') : 'transparent',
        color: hovered && danger ? 'var(--danger)' : 'var(--text-secondary)',
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.15s',
      }}
    >
      {children}
    </button>
  );
}
