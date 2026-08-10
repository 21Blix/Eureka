import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { BookOpen, Plus, Trash2, Edit2, AlertTriangle, Save, X } from 'lucide-react';

export default function Courses() {
  const { courses, loading, addCourse, updateCourse, deleteCourse, wipeOldData } = useData();
  
  const [newCourse, setNewCourse] = useState({
    name: '',
    color: '#EF0107',
    generateTasks: true
  });
  
  const [editingId, setEditingId] = useState(null);
  const [editCourse, setEditCourse] = useState({});

  async function handleAddCourse(e) {
    e.preventDefault();
    if (!newCourse.name.trim()) return;

    try {
      await addCourse({
        name: newCourse.name.trim(),
        color: newCourse.color,
        generateTasks: newCourse.generateTasks
      });
      setNewCourse({ ...newCourse, name: '' });
    } catch (error) {
      console.error("Error adding course: ", error);
    }
  }

  async function handleDeleteCourse(id) {
    if (!window.confirm("Are you sure you want to delete this course? This will also permanently delete associated timetable entries and weekly tasks.")) return;
    try {
      await deleteCourse(id);
    } catch (error) {
      console.error("Error deleting course: ", error);
    }
  }

  function startEditing(course) {
    setEditingId(course.id);
    setEditCourse({ ...course });
  }

  async function saveEdit() {
    if (!editCourse.name?.trim()) return;
    try {
      await updateCourse(editingId, {
        name: editCourse.name.trim(),
        color: editCourse.color,
        generateTasks: editCourse.generateTasks
      });
      setEditingId(null);
    } catch (error) {
      console.error("Error updating course: ", error);
    }
  }

  async function handleWipeOldData() {
    if (!window.confirm("WARNING: This will delete ALL existing Timetable entries and Weekly Tasks permanently. Are you sure?")) return;
    try {
      await wipeOldData();
      alert("All old data wiped successfully!");
    } catch (error) {
      console.error("Error wiping data: ", error);
      alert("Failed to wipe data. See console.");
    }
  }

  return (
    <div className="animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl mb-1">Manage Courses</h1>
          <p className="text-muted">Create and organize your subjects</p>
        </div>
        <button onClick={handleWipeOldData} className="btn bg-danger/10 text-danger hover:bg-danger hover:text-white flex items-center gap-2 transition-colors">
          <AlertTriangle size={18} /> Wipe Old Data
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Course Form */}
        <div className="lg:col-span-1">
          <div className="card shadow-premium sticky top-6 animate-fade-in rounded-2xl p-6">
            <h3 className="text-xl mb-4 flex items-center gap-2"><Plus size={20} className="text-accent-primary"/> Add New Course</h3>
            <form onSubmit={handleAddCourse} className="flex flex-col gap-4">
              <div className="form-group mb-0">
                <label className="form-label">Course Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Advanced Mathematics"
                  value={newCourse.name}
                  onChange={(e) => setNewCourse({...newCourse, name: e.target.value})}
                  required
                />
              </div>
              
              <div className="form-group mb-0 flex items-center gap-4">
                <label className="form-label mb-0">Theme Color</label>
                <div className="flex items-center gap-3">
                  <input 
                    type="color" 
                    className="w-10 h-10 p-0 border-0 bg-transparent rounded cursor-pointer"
                    value={newCourse.color}
                    onChange={(e) => setNewCourse({...newCourse, color: e.target.value})}
                  />
                  <span className="text-sm font-mono text-muted uppercase">{newCourse.color}</span>
                </div>
              </div>
              
              <div className="form-group mb-0 flex items-center gap-3 bg-bg-secondary p-3 rounded-lg border border-bg-tertiary">
                <input 
                  type="checkbox" 
                  id="generateTasks"
                  checked={newCourse.generateTasks}
                  onChange={(e) => setNewCourse({...newCourse, generateTasks: e.target.checked})}
                  className="w-5 h-5 accent-accent-primary cursor-pointer"
                />
                <label htmlFor="generateTasks" className="text-sm cursor-pointer select-none">
                  Automatically generate weekly tasks for this course
                </label>
              </div>

              <button type="submit" className="btn btn-primary mt-2">
                Create Course
              </button>
            </form>
          </div>
        </div>

        {/* Course List */}
        <div className="lg:col-span-2">
          {loading ? (
            <div className="flex justify-center p-8 text-muted">Loading courses...</div>
          ) : (
            <div className="flex flex-col gap-4">
              {courses.length === 0 ? (
                <div className="card text-center py-12 text-muted">
                  <BookOpen size={48} className="mx-auto mb-4 opacity-20" />
                  <p>You haven't added any courses yet.</p>
                </div>
              ) : (
                courses.map(course => (
                  <div key={course.id} className="card shadow-sm hover-lift flex flex-col gap-3 border-l-4 transition-all rounded-xl p-5" style={{ borderLeftColor: course.color }}>
                    {editingId === course.id ? (
                      <div className="flex flex-col gap-3">
                        <div className="flex gap-3">
                          <input 
                            type="text" 
                            className="form-input flex-1" 
                            value={editCourse.name}
                            onChange={(e) => setEditCourse({...editCourse, name: e.target.value})}
                          />
                          <input 
                            type="color" 
                            className="w-10 h-10 p-0 border-0 bg-transparent rounded cursor-pointer self-center"
                            value={editCourse.color}
                            onChange={(e) => setEditCourse({...editCourse, color: e.target.value})}
                          />
                        </div>
                        <div className="flex items-center gap-3">
                           <input 
                            type="checkbox" 
                            id="editGenerateTasks"
                            checked={editCourse.generateTasks}
                            onChange={(e) => setEditCourse({...editCourse, generateTasks: e.target.checked})}
                            className="w-4 h-4 accent-accent-primary cursor-pointer"
                          />
                          <label htmlFor="editGenerateTasks" className="text-sm select-none cursor-pointer">Auto-generate weekly tasks</label>
                        </div>
                        <div className="flex gap-2 justify-end mt-2">
                          <button onClick={() => setEditingId(null)} className="btn-icon bg-bg-secondary hover:bg-bg-tertiary">
                            <X size={18} />
                          </button>
                          <button onClick={saveEdit} className="btn-icon bg-success/10 text-success hover:bg-success hover:text-white">
                            <Save size={18} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-center">
                        <div>
                          <h3 className="text-xl font-bold mb-1">{course.name}</h3>
                          <p className="text-sm text-muted">
                            {course.generateTasks ? "✨ Tasks enabled" : "⏸ Tasks disabled"}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            className="btn-icon text-text-secondary hover:text-accent-primary hover:bg-accent-primary/10"
                            onClick={() => startEditing(course)}
                            title="Edit course"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            className="btn-icon text-danger hover:bg-danger/10 hover:text-danger"
                            onClick={() => handleDeleteCourse(course.id)}
                            title="Delete course"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
