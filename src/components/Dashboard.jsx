import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react';

const FALLBACK_QUOTES = [
  { q: "The only way to do great work is to love what you do.", a: "Steve Jobs" },
  { q: "Believe you can and you're halfway there.", a: "Theodore Roosevelt" },
  { q: "It always seems impossible until it's done.", a: "Nelson Mandela" },
  { q: "Do not wait; the time will never be 'just right.'", a: "Napoleon Hill" },
  { q: "Success is not final, failure is not fatal: it is the courage to continue that counts.", a: "Winston Churchill" },
  { q: "Learning never exhausts the mind.", a: "Leonardo da Vinci" },
  { q: "The secret of getting ahead is getting started.", a: "Mark Twain" },
  { q: "Act as if what you do makes a difference. It does.", a: "William James" },
];

export default function Dashboard() {
  const { currentUser } = useAuth();
  const { courses, timetable, tasks, loading } = useData();
  const [quote, setQuote] = useState(null);

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateFormatted = format(today, 'MMMM do, yyyy');

  useEffect(() => {
    async function fetchQuote() {
      try {
        // Try direct call first
        const response = await fetch('https://zenquotes.io/api/random');
        if (response.ok) {
          const data = await response.json();
          if (data && data[0]) {
            setQuote({ q: data[0].q, a: data[0].a });
            return;
          }
        }
      } catch (err) {
        console.warn("Direct ZenQuotes fetch failed, trying proxy...", err);
      }

      try {
        // Try proxy call
        const response = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent('https://zenquotes.io/api/random')}`);
        if (response.ok) {
          const proxyData = await response.json();
          const data = JSON.parse(proxyData.contents);
          if (data && data[0]) {
            setQuote({ q: data[0].q, a: data[0].a });
            return;
          }
        }
      } catch (err) {
        console.warn("Proxy ZenQuotes fetch failed, using fallback.", err);
      }

      // Fallback
      const randomIndex = Math.floor(Math.random() * FALLBACK_QUOTES.length);
      setQuote(FALLBACK_QUOTES[randomIndex]);
    }

    fetchQuote();
  }, []);

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center min-h-[50vh] text-muted">
        Loading dashboard...
      </div>
    );
  }

  // 1. Process today's classes from cached timetable
  const todayClasses = timetable
    .filter(cls => cls.day === dayName)
    .map(cls => {
      const courseInfo = courses.find(c => c.id === cls.courseId);
      return {
        id: cls.id,
        ...cls,
        courseName: courseInfo ? courseInfo.name : (cls.name || 'Unknown Course'),
        color: courseInfo ? courseInfo.color : (cls.color || 'var(--accent-primary)'),
      };
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // 2. Process tasks statistics for current week
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString();
  const currentWeekTasks = tasks.filter(t => t.weekStart === currentStart);
  const pendingTasksCount = currentWeekTasks.filter(t => !t.completed).length;
  const completedTasksCount = currentWeekTasks.filter(t => t.completed).length;

  const totalTasks = pendingTasksCount + completedTasksCount;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasksCount / totalTasks) * 100);

  return (
    <div className="animate-fade-in flex flex-col gap-8">
      {/* Header and Zen Quote */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-bg-tertiary">
        <div>
          <h1 className="text-3xl mb-1.5 text-primary font-bold">Hello there!</h1>
          <p className="text-muted text-lg font-medium">Today is {dayName}, {dateFormatted}</p>
        </div>
        
        {quote && (
          <div className="max-w-md bg-bg-secondary/40 border border-bg-tertiary/75 p-4 rounded-xl flex flex-col gap-1.5 backdrop-blur-sm self-start md:self-auto shadow-sm">
            <p className="text-sm italic text-text-primary font-medium" style={{ lineHeight: 1.45 }}>
              "{quote.q}"
            </p>
            <p className="text-[11px] text-text-secondary text-right font-semibold tracking-wider uppercase">
              — {quote.a}
            </p>
          </div>
        )}
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Quick Stats Grid */}
        <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card flex items-center gap-4 py-5 shadow-sm">
            <div className="p-3 bg-warning/10 text-warning rounded-xl">
              <AlertCircle size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold">{pendingTasksCount}</h3>
              <p className="text-muted text-sm font-medium">Pending Tasks</p>
            </div>
          </div>
          
          <div className="card flex items-center gap-4 py-5 shadow-sm">
            <div className="p-3 bg-success/10 text-success rounded-xl">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold">{completedTasksCount}</h3>
              <p className="text-muted text-sm font-medium">Completed Tasks</p>
            </div>
          </div>
          
          <div className="card flex flex-col justify-center gap-3 py-5 shadow-sm">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted font-medium">Weekly Progress</span>
              <span className="font-bold text-accent-primary">{progressPercent}%</span>
            </div>
            <div className="w-full bg-bg-tertiary rounded-full h-2">
              <div 
                className="bg-accent-primary h-2 rounded-full transition-all duration-500" 
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Today's Classes */}
        <div className="lg:col-span-2">
          <div className="card h-full flex flex-col shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl flex items-center gap-2">
                <BookOpen size={20} className="text-accent-secondary" /> Today's Classes
              </h3>
              <Link to="/timetable" className="text-sm font-semibold text-accent-primary hover:text-accent-hover flex items-center gap-0.5 no-underline">
                Manage <ChevronRight size={16} />
              </Link>
            </div>
            
            {todayClasses.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12 text-muted border-2 border-dashed border-bg-tertiary rounded-xl">
                <p className="font-medium">No classes scheduled for today! 🎉</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {todayClasses.map(cls => (
                  <div 
                    key={cls.id} 
                    className="p-4 rounded-xl border border-bg-tertiary bg-bg-primary/50 flex justify-between items-center border-l-4 shadow-sm" 
                    style={{ borderLeftColor: cls.color }}
                  >
                    <div>
                      <h4 className="font-semibold text-base text-text-primary">{cls.courseName}</h4>
                    </div>
                    <div className="flex items-center gap-2 text-muted bg-bg-secondary px-3 py-1.5 rounded-lg text-xs font-semibold border border-bg-tertiary">
                      <Clock size={13} />
                      {cls.startTime} - {cls.endTime}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-1 flex flex-col gap-5">
           <Link to="/timer" className="card hover:border-accent-primary transition-all group no-underline text-text-primary block shadow-sm">
             <h3 className="text-lg mb-1.5 flex justify-between items-center">
               Start Studying
               <div className="p-1.5 bg-accent-primary/10 rounded-lg group-hover:bg-accent-primary group-hover:text-white transition-colors">
                 <ChevronRight size={18} />
               </div>
             </h3>
             <p className="text-sm text-muted leading-relaxed">Launch the focus timer and track your session.</p>
           </Link>
           
           <Link to="/tasks" className="card hover:border-success transition-all group no-underline text-text-primary block shadow-sm">
             <h3 className="text-lg mb-1.5 flex justify-between items-center">
               Review Tasks
               <div className="p-1.5 bg-success/10 text-success rounded-lg group-hover:bg-success group-hover:text-white transition-colors">
                 <ChevronRight size={18} />
               </div>
             </h3>
             <p className="text-sm text-muted leading-relaxed">Check off your study goals for this week.</p>
           </Link>
        </div>

      </div>
    </div>
  );
}
