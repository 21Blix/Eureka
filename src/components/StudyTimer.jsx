import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { Play, Pause, Square, Save, RotateCcw } from 'lucide-react';

export default function StudyTimer() {
  const { currentUser } = useAuth();
  
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  
  const [isActive, setIsActive] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    fetchCourses();
  }, [currentUser]);

  useEffect(() => {
    let interval = null;
    if (isActive) {
      interval = setInterval(() => {
        setSeconds(seconds => seconds + 1);
      }, 1000);
    } else if (!isActive && seconds !== 0) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isActive, seconds]);

  async function fetchCourses() {
    try {
      const q = query(collection(db, 'timetable'), where('userId', '==', currentUser.uid));
      const snap = await getDocs(q);
      const unique = new Set();
      snap.forEach(doc => unique.add(doc.data().name));
      setCourses(Array.from(unique));
      if (unique.size > 0) {
        setSelectedCourse(Array.from(unique)[0]);
      }
    } catch (error) {
      console.error(error);
    }
  }

  function toggleTimer() {
    setIsActive(!isActive);
  }

  function resetTimer() {
    setSeconds(0);
    setIsActive(false);
  }

  async function saveSession() {
    if (seconds < 60) {
      alert("Session is too short to save (minimum 1 minute).");
      return;
    }
    if (!selectedCourse) {
      alert("Please select a course to tag this session.");
      return;
    }

    try {
      setIsActive(false);
      await addDoc(collection(db, 'study_sessions'), {
        userId: currentUser.uid,
        courseName: selectedCourse,
        durationSeconds: seconds,
        date: new Date().toISOString(),
        createdAt: Timestamp.now()
      });
      alert(`Saved ${formatTime(seconds)} of study time for ${selectedCourse}!`);
      setSeconds(0);
    } catch (error) {
      console.error("Error saving session", error);
      alert("Failed to save session.");
    }
  }

  function formatTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  return (
    <div className="animate-fade-in flex flex-col items-center justify-center min-h-[80vh]">
      <div className="card glass-panel text-center max-w-md w-full">
        <h2 className="text-2xl mb-2">Focus Session</h2>
        <p className="text-muted mb-6">Track your study time and stay productive</p>
        
        <div className="form-group text-left">
          <label className="form-label">Select Course</label>
          <select 
            className="form-select bg-bg-primary/50"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            disabled={isActive}
          >
            <option value="" disabled>Select a course...</option>
            {courses.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="timer-display">
          {formatTime(seconds)}
        </div>

        <div className="flex justify-center gap-4 mt-8">
          <button 
            onClick={toggleTimer}
            className={`btn ${isActive ? 'btn-danger' : 'btn-primary'} flex-1`}
          >
            {isActive ? <><Pause size={20}/> Pause</> : <><Play size={20}/> Start</>}
          </button>
          
          <button 
            onClick={resetTimer}
            className="btn btn-secondary"
            title="Reset Timer"
          >
            <RotateCcw size={20} />
          </button>

          <button 
            onClick={saveSession}
            className="btn btn-secondary bg-success/10 text-success hover:bg-success/20 border-success/20"
            disabled={seconds < 60 || isActive}
            title="Save Session"
          >
            <Save size={20} />
          </button>
        </div>
        
        <p className="text-xs text-muted mt-6">
          Minimum 1 minute required to save a session.
        </p>
      </div>
    </div>
  );
}
