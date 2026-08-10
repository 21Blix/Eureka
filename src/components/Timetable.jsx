import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { Plus, Trash2, Clock, Calendar as CalendarIcon, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function Timetable() {
  const { courses, timetable, loading, addTimetableItem, deleteTimetableItem } = useData();
  
  const [newSchedule, setNewSchedule] = useState({
    courseId: '',
    day: 'Monday',
    startTime: '09:00',
    endTime: '10:00'
  });

  // Set default courseId once courses load
  useEffect(() => {
    if (courses.length > 0 && !newSchedule.courseId) {
      setNewSchedule(prev => ({ ...prev, courseId: courses[0].id }));
    }
  }, [courses, newSchedule.courseId]);

  async function handleAddSchedule(e) {
    e.preventDefault();
    if (!newSchedule.courseId) {
      alert("Please select a course first.");
      return;
    }

    try {
      await addTimetableItem({
        courseId: newSchedule.courseId,
        day: newSchedule.day,
        startTime: newSchedule.startTime,
        endTime: newSchedule.endTime
      });
    } catch (error) {
      console.error("Error adding schedule: ", error);
    }
  }

  async function handleDeleteSchedule(id) {
    try {
      await deleteTimetableItem(id);
    } catch (error) {
      console.error("Error deleting schedule: ", error);
    }
  }

  // Map and join schedules in memory
  const processedSchedules = timetable.map(slot => {
    const courseInfo = courses.find(c => c.id === slot.courseId);
    return {
      ...slot,
      courseName: courseInfo ? courseInfo.name : slot.name || 'Unknown Course',
      color: courseInfo ? courseInfo.color : slot.color || '#808080'
    };
  });

  const groupedSchedules = DAYS_OF_WEEK.reduce((acc, day) => {
    acc[day] = processedSchedules.filter(c => c.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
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
          <div className="card sticky top-6">
            <h3 className="text-xl mb-4 flex items-center gap-2"><Plus size={20} className="text-accent-primary"/> Add Schedule</h3>
            
            {courses.length === 0 && !loading ? (
              <div className="bg-warning/10 text-warning p-4 rounded-xl border border-warning/20 mb-4 flex flex-col gap-2">
                <p className="text-sm font-medium">You need to create a course first!</p>
                <Link to="/courses" className="btn bg-warning text-white hover:bg-warning/90 text-sm py-1.5 w-full text-center no-underline">
                  Go to Courses
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAddSchedule} className="flex flex-col gap-4">
                <div className="form-group mb-0">
                  <label className="form-label">Select Course</label>
                  <select 
                    className="form-select"
                    value={newSchedule.courseId}
                    onChange={(e) => setNewSchedule({...newSchedule, courseId: e.target.value})}
                    required
                  >
                    {courses.length > 0 ? (
                      courses.map(course => (
                        <option key={course.id} value={course.id}>{course.name}</option>
                      ))
                    ) : (
                      <option value="" disabled>Loading courses...</option>
                    )}
                  </select>
                </div>
                
                <div className="form-group mb-0">
                  <label className="form-label">Day of Week</label>
                  <select 
                    className="form-select"
                    value={newSchedule.day}
                    onChange={(e) => setNewSchedule({...newSchedule, day: e.target.value})}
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
                      value={newSchedule.startTime}
                      onChange={(e) => setNewSchedule({...newSchedule, startTime: e.target.value})}
                      required
                    />
                  </div>
                  <div className="form-group mb-0 flex-1">
                    <label className="form-label">End Time</label>
                    <input 
                      type="time" 
                      className="form-input" 
                      value={newSchedule.endTime}
                      onChange={(e) => setNewSchedule({...newSchedule, endTime: e.target.value})}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary mt-2" disabled={courses.length === 0}>
                  Save Schedule
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {loading ? (
            <div className="flex justify-center p-8 text-muted">Loading schedule...</div>
          ) : (
            <div className="flex flex-col gap-6">
              {DAYS_OF_WEEK.map(day => {
                const daySchedules = groupedSchedules[day];
                if (daySchedules.length === 0) return null;
                
                return (
                  <div key={day} className="card animate-fade-in">
                    <h3 className="text-lg mb-4 pb-2 border-b border-bg-tertiary flex items-center gap-2">
                      <CalendarIcon size={18} className="text-accent-secondary"/> {day}
                    </h3>
                    <div className="list-container">
                      {daySchedules.map(schedule => (
                        <div key={schedule.id} className="list-item border-l-4 shadow-sm" style={{ borderLeftColor: schedule.color }}>
                          <div className="flex-1">
                            <h4 className="text-lg mb-1">{schedule.courseName}</h4>
                            <div className="flex items-center gap-2 text-sm text-muted">
                              <Clock size={14} /> 
                              {schedule.startTime} - {schedule.endTime}
                            </div>
                          </div>
                          <button 
                            className="btn-icon text-danger hover:bg-danger/10 hover:text-danger"
                            onClick={() => handleDeleteSchedule(schedule.id)}
                            title="Remove schedule"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              
              {processedSchedules.length === 0 && (
                <div className="card text-center py-12 text-muted">
                  <CalendarIcon size={48} className="mx-auto mb-4 opacity-20" />
                  <p>Your timetable is empty. Add a schedule to get started.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
