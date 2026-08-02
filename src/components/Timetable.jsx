import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { Plus, Trash2, Clock, Calendar as CalendarIcon } from 'lucide-react';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Timetable() {
  const { currentUser } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [newCourse, setNewCourse] = useState({
    name: '',
    day: 'Monday',
    startTime: '09:00',
    endTime: '10:00',
    color: '#6366f1' // Default accent color
  });

  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#06b6d4'];

  useEffect(() => {
    fetchCourses();
  }, [currentUser]);

  async function fetchCourses() {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'timetable'), 
        where('userId', '==', currentUser.uid),
        orderBy('day'),
        orderBy('startTime')
      );
      const querySnapshot = await getDocs(q);
      const coursesData = [];
      querySnapshot.forEach((doc) => {
        coursesData.push({ id: doc.id, ...doc.data() });
      });
      setCourses(coursesData);
    } catch (error) {
      console.error("Error fetching courses: ", error);
    }
    setLoading(false);
  }

  async function handleAddCourse(e) {
    e.preventDefault();
    if (!newCourse.name) return;

    try {
      await addDoc(collection(db, 'timetable'), {
        ...newCourse,
        userId: currentUser.uid,
        createdAt: new Date()
      });
      setNewCourse({ ...newCourse, name: '' }); // Reset name
      fetchCourses();
    } catch (error) {
      console.error("Error adding course: ", error);
    }
  }

  async function handleDeleteCourse(id) {
    try {
      await deleteDoc(doc(db, 'timetable', id));
      fetchCourses();
    } catch (error) {
      console.error("Error deleting course: ", error);
    }
  }

  const groupedCourses = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = courses.filter(c => c.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    return acc;
  }, {});

  return (
    <div className="animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl mb-1">Timetable Manager</h1>
          <p className="text-muted">Manage your classes and schedule</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="card glass-panel sticky top-6">
            <h3 className="text-xl mb-4 flex items-center gap-2"><Plus size={20} className="text-accent-primary"/> Add Course</h3>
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
              
              <div className="form-group mb-0">
                <label className="form-label">Day of Week</label>
                <select 
                  className="form-select"
                  value={newCourse.day}
                  onChange={(e) => setNewCourse({...newCourse, day: e.target.value})}
                >
                  {DAYS_OF_WEEK.map(day => <option key={day} value={day}>{day}</option>)}
                </select>
              </div>

              <div className="flex gap-4">
                <div className="form-group mb-0 flex-1">
                  <label className="form-label">Start Time</label>
                  <input 
                    type="time" 
                    className="form-input" 
                    value={newCourse.startTime}
                    onChange={(e) => setNewCourse({...newCourse, startTime: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group mb-0 flex-1">
                  <label className="form-label">End Time</label>
                  <input 
                    type="time" 
                    className="form-input" 
                    value={newCourse.endTime}
                    onChange={(e) => setNewCourse({...newCourse, endTime: e.target.value})}
                    required
                  />
                </div>
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Label Color</label>
                <div className="flex gap-2 flex-wrap">
                  {colors.map(color => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full cursor-pointer border-2 transition-all ${newCourse.color === color ? 'border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setNewCourse({...newCourse, color})}
                    />
                  ))}
                </div>
              </div>

              <button type="submit" className="btn btn-primary mt-2">
                Save Course
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2">
          {loading ? (
            <div className="flex justify-center p-8 text-muted">Loading schedule...</div>
          ) : (
            <div className="flex flex-col gap-6">
              {DAYS_OF_WEEK.map(day => {
                const dayCourses = groupedCourses[day];
                if (dayCourses.length === 0) return null;
                
                return (
                  <div key={day} className="card">
                    <h3 className="text-lg mb-4 pb-2 border-b border-bg-tertiary flex items-center gap-2">
                      <CalendarIcon size={18} className="text-accent-secondary"/> {day}
                    </h3>
                    <div className="list-container">
                      {dayCourses.map(course => (
                        <div key={course.id} className="list-item border-l-4" style={{ borderLeftColor: course.color }}>
                          <div className="flex-1">
                            <h4 className="text-lg mb-1">{course.name}</h4>
                            <div className="flex items-center gap-2 text-sm text-muted">
                              <Clock size={14} /> 
                              {course.startTime} - {course.endTime}
                            </div>
                          </div>
                          <button 
                            className="btn-icon text-danger hover:bg-danger/10 hover:text-danger"
                            onClick={() => handleDeleteCourse(course.id)}
                            title="Remove course"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              
              {courses.length === 0 && (
                <div className="card text-center py-12 text-muted">
                  <CalendarIcon size={48} className="mx-auto mb-4 opacity-20" />
                  <p>Your timetable is empty. Add a course to get started.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
