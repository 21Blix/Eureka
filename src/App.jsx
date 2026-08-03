import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Auth from './components/Auth';
// Placeholder components, will create these next
import Dashboard from './components/Dashboard';
import Courses from './components/Courses';
import Timetable from './components/Timetable';
import WeeklyTasks from './components/WeeklyTasks';
import StudyTimer from './components/StudyTimer';
import Analytics from './components/Analytics';

function PrivateRoute({ children }) {
  const { currentUser } = useAuth();
  return currentUser ? children : <Navigate to="/login" />;
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Auth />} />
          
          <Route path="/" element={
            <PrivateRoute>
              <Layout />
            </PrivateRoute>
          }>
            <Route index element={<Dashboard />} />
            <Route path="courses" element={<Courses />} />
            <Route path="timetable" element={<Timetable />} />
            <Route path="tasks" element={<WeeklyTasks />} />
            <Route path="timer" element={<StudyTimer />} />
            <Route path="analytics" element={<Analytics />} />
          </Route>
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
