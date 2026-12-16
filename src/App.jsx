import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { TimerProvider } from './context/TimerContext';
import Layout from './components/Layout';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
const Courses = React.lazy(() => import('./components/Courses'));
import Timetable from './components/Timetable';
import WeeklyTasks from './components/WeeklyTasks';
import StudyTimer from './components/StudyTimer';
import StateCard from './components/StateCard';
import Info, { PublicLegalPage } from './components/Info';
import CookieBanner from './components/CookieBanner';
const Analytics = React.lazy(() => import('./components/Analytics'));
const Presets = React.lazy(() => import('./components/Presets'));

function PrivateRoute({ children }) {
  const { currentUser } = useAuth();
  const location = useLocation();
  if (currentUser) return children;
  const from = `${location.pathname}${location.search}${location.hash}`;
  return <Navigate to="/login" state={{ from }} replace />;
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <DataProvider>
          <TimerProvider>
            <Routes>
              <Route path="/login" element={<Auth />} />
              <Route path="/privacy" element={<PublicLegalPage docType="privacy" />} />
              <Route path="/terms" element={<PublicLegalPage docType="terms" />} />
              
              <Route path="/" element={
                <PrivateRoute>
                  <Layout />
                </PrivateRoute>
              }>
                <Route index element={<Dashboard />} />
                <Route path="courses" element={
                  <React.Suspense fallback={<div className="page-shell"><StateCard variant="loading" title="Loading courses…" /></div>}>
                    <Courses />
                  </React.Suspense>
                } />
                <Route path="timetable" element={<Timetable />} />
                <Route path="presets" element={
                  <React.Suspense fallback={<div className="page-shell"><StateCard variant="loading" title="Loading presets…" /></div>}>
                    <Presets />
                  </React.Suspense>
                } />
                <Route path="tasks" element={<WeeklyTasks />} />
                <Route path="timer" element={<StudyTimer />} />
                <Route path="analytics" element={
                  <React.Suspense fallback={<div className="page-shell"><StateCard variant="loading" title="Loading analytics…" /></div>}>
                    <Analytics />
                  </React.Suspense>
                } />
                <Route path="info" element={<Info />} />
              </Route>
            </Routes>
            <CookieBanner />
          </TimerProvider>
        </DataProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
