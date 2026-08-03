import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { format, startOfWeek } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';

export default function Dashboard() {
  const { currentUser } = useAuth();
  const [todayClasses, setTodayClasses] = useState([]);
  const [pendingTasks, setPendingTasks] = useState(0);
  const [completedTasks, setCompletedTasks] = useState(0);
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateFormatted = format(today, 'MMMM do, yyyy');

  useEffect(() => {
    fetchDashboardData();
  }, [currentUser]);

  async function fetchDashboardData() {
    setLoading(true);
    try {
      // 1. Fetch courses map for name/color lookups
      const coursesQ = query(collection(db, 'courses'), where('userId', '==', currentUser.uid));
      const coursesSnap = await getDocs(coursesQ);
      const coursesMap = {};
      coursesSnap.forEach(doc => { coursesMap[doc.id] = doc.data(); });

      // 2. Fetch Today's Classes from timetable, join with courses
      const classesQ = query(
        collection(db, 'timetable'),
        where('userId', '==', currentUser.uid)
      );
      const classesSnap = await getDocs(classesQ);
      const classesData = [];
      classesSnap.forEach(doc => {
        const data = doc.data();
        if (data.day === dayName) {
          const courseInfo = data.courseId ? coursesMap[data.courseId] : null;
          classesData.push({
            id: doc.id,
            ...data,
            courseName: courseInfo ? courseInfo.name : (data.name || 'Unknown Course'),
            color: courseInfo ? courseInfo.color : (data.color || 'var(--accent-primary)'),
          });
        }
      });
      classesData.sort((a, b) => a.startTime.localeCompare(b.startTime));
      setTodayClasses(classesData);

      // 3. Fetch Tasks Stats for current week
      const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
      const tasksQ = query(
        collection(db, 'tasks'),
        where('userId', '==', currentUser.uid),
        where('weekStart', '==', currentStart.toISOString())
      );
      const tasksSnap = await getDocs(tasksQ);
      let pending = 0;
      let completed = 0;
      tasksSnap.forEach(doc => {
        if (doc.data().completed) completed++;
        else pending++;
      });
      setPendingTasks(pending);
      setCompletedTasks(completed);

    } catch (error) {
      console.error("Error fetching dashboard data", error);
    }
    setLoading(false);
  }

  const totalTasks = pendingTasks + completedTasks;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl mb-1 text-primary font-bold">Hello there!</h1>
        <p className="text-muted text-lg">Today is {dayName}, {dateFormatted}</p>
      </div>

      {loading ? (
        <div className="text-muted">Loading dashboard...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Stats Grid */}
          <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6 mb-2">
            <div className="card flex items-center gap-4">
              <div className="p-3 bg-warning/10 text-warning rounded-xl">
                <AlertCircle size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-bold">{pendingTasks}</h3>
                <p className="text-muted text-sm">Pending Tasks</p>
              </div>
            </div>
            
            <div className="card flex items-center gap-4">
              <div className="p-3 bg-success/10 text-success rounded-xl">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-bold">{completedTasks}</h3>
                <p className="text-muted text-sm">Completed Tasks</p>
              </div>
            </div>
            
            <div className="card flex flex-col justify-center gap-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">Weekly Progress</span>
                <span className="font-bold text-accent-primary">{progressPercent}%</span>
              </div>
              <div className="w-full bg-bg-tertiary rounded-full h-2 mt-1">
                <div 
                  className="bg-accent-primary h-2 rounded-full transition-all duration-500" 
                  style={{ width: `${progressPercent}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* Today's Classes */}
          <div className="lg:col-span-2">
            <div className="card h-full">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl flex items-center gap-2">
                  <BookOpen size={20} className="text-accent-secondary" /> Today's Classes
                </h3>
                <Link to="/timetable" className="text-sm text-accent-primary hover:text-accent-hover flex items-center gap-1">
                  Manage <ChevronRight size={16} />
                </Link>
              </div>
              
              {todayClasses.length === 0 ? (
                <div className="text-center py-10 text-muted border-2 border-dashed border-bg-tertiary rounded-xl">
                  <p>No classes scheduled for today! 🎉</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {todayClasses.map(cls => (
                    <div key={cls.id} className="p-4 rounded-xl border border-bg-tertiary bg-bg-primary/50 flex justify-between items-center border-l-4" style={{ borderLeftColor: cls.color }}>
                      <div>
                        <h4 className="font-semibold text-lg">{cls.courseName}</h4>
                      </div>
                      <div className="flex items-center gap-2 text-muted bg-bg-secondary px-3 py-1.5 rounded-lg text-sm">
                        <Clock size={14} />
                        {cls.startTime} - {cls.endTime}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="lg:col-span-1 flex flex-col gap-4">
             <Link to="/timer" className="card hover:border-accent-primary transition-all group no-underline text-text-primary block">
               <h3 className="text-lg mb-2 flex justify-between items-center">
                 Start Studying
                 <div className="p-1.5 bg-accent-primary/10 rounded-lg group-hover:bg-accent-primary group-hover:text-white transition-colors">
                   <ChevronRight size={18} />
                 </div>
               </h3>
               <p className="text-sm text-muted">Launch the focus timer and track your session.</p>
             </Link>
             
             <Link to="/tasks" className="card hover:border-success transition-all group no-underline text-text-primary block">
               <h3 className="text-lg mb-2 flex justify-between items-center">
                 Review Tasks
                 <div className="p-1.5 bg-success/10 text-success rounded-lg group-hover:bg-success group-hover:text-white transition-colors">
                   <ChevronRight size={18} />
                 </div>
               </h3>
               <p className="text-sm text-muted">Check off your study goals for this week.</p>
             </Link>
          </div>

        </div>
      )}
    </div>
  );
}
