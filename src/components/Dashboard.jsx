import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek, parse, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CheckCircle2, Play, Check, Quote } from 'lucide-react';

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
  const [currentTime, setCurrentTime] = useState(new Date());

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateFormatted = format(today, 'MMMM do, yyyy');

  // Update current time every minute for live class tracking
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function fetchQuote() {
      try {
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

      const randomIndex = Math.floor(Math.random() * FALLBACK_QUOTES.length);
      setQuote(FALLBACK_QUOTES[randomIndex]);
    }

    fetchQuote();
  }, []);

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center min-h-[50vh] text-muted">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin-slow">
            <Clock size={32} style={{ color: 'var(--accent-primary)' }} />
          </div>
          <span className="text-lg font-semibold text-text-secondary">Loading Dashboard...</span>
        </div>
      </div>
    );
  }

  // 1. Process today's classes from cached timetable
  const todayClasses = timetable
    .filter(cls => cls.day === dayName)
    .map(cls => {
      const courseInfo = courses.find(c => c.id === cls.courseId);
      
      let status = 'upcoming'; // upcoming, live, finished
      let statusMessage = '';
      let isLive = false;

      try {
        const startTime = parse(cls.startTime, 'HH:mm', currentTime);
        const endTime = parse(cls.endTime, 'HH:mm', currentTime);

        if (isAfter(currentTime, endTime)) {
          status = 'finished';
          statusMessage = 'Finished';
        } else if (isAfter(currentTime, startTime) && isBefore(currentTime, endTime)) {
          status = 'live';
          isLive = true;
          const minsLeft = differenceInMinutes(endTime, currentTime);
          statusMessage = `Live Now · ${minsLeft}m left`;
        } else {
          status = 'upcoming';
          const minsUntil = differenceInMinutes(startTime, currentTime);
          if (minsUntil <= 60 && minsUntil > 0) {
            statusMessage = `Starts in ${minsUntil}m`;
          } else {
            statusMessage = `Upcoming`;
          }
        }
      } catch (e) {
        statusMessage = '';
      }

      return {
        id: cls.id,
        ...cls,
        courseName: courseInfo ? courseInfo.name : (cls.name || 'Unknown Course'),
        color: courseInfo ? courseInfo.color : (cls.color || 'var(--accent-primary)'),
        status,
        statusMessage,
        isLive
      };
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Determine the next class (first one that is live or upcoming)
  const nextClass = todayClasses.find(c => c.status === 'live' || c.status === 'upcoming');

  // 2. Process tasks statistics for current week
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString();
  const currentWeekTasks = tasks.filter(t => t.weekStart === currentStart);
  const pendingTasksCount = currentWeekTasks.filter(t => !t.completed).length;
  const completedTasksCount = currentWeekTasks.filter(t => t.completed).length;

  const totalTasks = pendingTasksCount + completedTasksCount;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasksCount / totalTasks) * 100);

  return (
    <div className="animate-fade-in flex flex-col gap-10 pb-16 max-w-6xl mx-auto">
      
      {/* 1. Hello Card */}
      <div className="flex flex-col">
        <h1 className="text-4xl md:text-5xl mb-2 text-text-primary font-bold tracking-tight">Hello there!</h1>
        <p className="text-muted text-xl font-medium tracking-wide">{dayName}, {dateFormatted}</p>
      </div>
      
      {/* 2. Large Quote Card */}
      {quote && (
        <div className="card shadow-premium p-8 md:p-10 rounded-3xl flex flex-col gap-6 relative overflow-hidden bg-bg-secondary border border-bg-tertiary">
          <Quote size={80} className="absolute -top-4 -left-4 text-bg-tertiary opacity-50" />
          <div className="relative z-10 flex flex-col gap-4 pl-4 md:pl-8 border-l-4 border-accent-primary">
            <p className="text-xl md:text-3xl italic text-text-primary font-semibold leading-relaxed" style={{ fontFamily: "'Outfit', sans-serif" }}>
              "{quote.q}"
            </p>
            <p className="text-sm md:text-base text-text-secondary font-bold tracking-widest uppercase">
              — {quote.a}
            </p>
          </div>
        </div>
      )}

      {/* 3. Stats Cards (Horizontal) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card shadow-premium hover-lift p-6 flex flex-col gap-4 rounded-2xl border-t-4 border-warning">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-warning/10 text-warning rounded-2xl">
              <AlertCircle size={28} />
            </div>
            <h3 className="text-5xl font-extrabold text-text-primary">{pendingTasksCount}</h3>
          </div>
          <p className="text-muted text-sm font-bold uppercase tracking-wider">Pending Tasks</p>
        </div>
        
        <div className="card shadow-premium hover-lift p-6 flex flex-col gap-4 rounded-2xl border-t-4 border-success">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-success/10 text-success rounded-2xl">
              <CheckCircle2 size={28} />
            </div>
            <h3 className="text-5xl font-extrabold text-text-primary">{completedTasksCount}</h3>
          </div>
          <p className="text-muted text-sm font-bold uppercase tracking-wider">Completed Tasks</p>
        </div>
        
        <div className="card shadow-premium hover-lift p-6 flex flex-col justify-between gap-3 rounded-2xl border-t-4 border-accent-primary">
          <div className="flex justify-between items-center text-sm mb-4">
            <span className="text-muted font-bold uppercase tracking-wider">Weekly Progress</span>
            <span className="font-extrabold text-accent-primary text-2xl">{progressPercent}%</span>
          </div>
          <div className="w-full bg-bg-tertiary rounded-full h-4 mt-auto overflow-hidden">
            <div 
              className="h-4 rounded-full transition-all duration-1000 ease-out" 
              style={{ width: `${progressPercent}%`, background: 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))' }}
            ></div>
          </div>
        </div>
      </div>

      {/* 4. Upcoming Class Banner */}
      <div className="flex flex-col gap-4">
        <h3 className="text-2xl font-bold flex items-center gap-3 text-text-primary tracking-tight">
          <div className="p-2 bg-bg-secondary rounded-xl border border-bg-tertiary">
            <Play size={20} className="text-accent-primary" fill="currentColor" /> 
          </div>
          Up Next
        </h3>
        
        {nextClass ? (
          <div className="card shadow-premium hover-lift p-6 md:p-8 rounded-3xl relative overflow-hidden" style={{ borderLeft: `6px solid ${nextClass.color}` }}>
             {nextClass.isLive && (
                <div className="absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20" style={{ background: nextClass.color, transform: 'translate(30%, -30%)' }} />
             )}
             <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
               <div>
                 <div className="flex items-center gap-2 mb-2">
                   <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: nextClass.color, boxShadow: `0 0 12px ${nextClass.color}` }} className={nextClass.isLive ? 'animate-pulse' : ''} />
                   <span className="text-sm font-bold uppercase tracking-widest" style={{ color: nextClass.color }}>
                     {nextClass.statusMessage}
                   </span>
                 </div>
                 <h2 className="text-3xl md:text-4xl font-bold text-text-primary tracking-tight">{nextClass.courseName}</h2>
               </div>
               
               <div className="flex items-center gap-2 text-xl font-bold text-text-secondary bg-bg-primary px-5 py-3 rounded-2xl border border-bg-tertiary">
                 <Clock size={24} className="text-text-primary" />
                 {nextClass.startTime} — {nextClass.endTime}
               </div>
             </div>
          </div>
        ) : (
          <div className="card shadow-premium p-8 rounded-3xl border-2 border-dashed border-bg-tertiary flex flex-col items-center justify-center text-center gap-2">
            <div className="p-4 bg-success/10 text-success rounded-full mb-2">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-2xl font-bold text-text-primary">No classes left today!</h3>
            <p className="text-muted">You are all caught up with your schedule.</p>
          </div>
        )}
      </div>

      {/* 5. Today's Timetable */}
      <div className="flex flex-col gap-4">
        <h3 className="text-2xl font-bold flex items-center gap-3 text-text-primary tracking-tight">
          <div className="p-2 bg-bg-secondary rounded-xl border border-bg-tertiary">
            <BookOpen size={20} className="text-text-secondary" /> 
          </div>
          Today's Timetable
        </h3>
        
        {todayClasses.length === 0 ? (
          <div className="card shadow-sm p-6 rounded-2xl text-center text-muted border border-bg-tertiary">
            No classes scheduled for today.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {todayClasses.map(cls => {
              const isDim = cls.status === 'finished';
              const isBright = cls.status === 'live' || cls.status === 'upcoming';
              
              return (
                <div 
                  key={cls.id} 
                  className={`card rounded-2xl p-5 flex flex-col gap-3 transition-all duration-300 ${isBright ? 'shadow-premium hover-lift' : 'shadow-none'}`}
                  style={{
                    opacity: isDim ? 0.6 : 1,
                    background: isBright ? 'var(--bg-secondary)' : 'color-mix(in srgb, var(--bg-primary) 50%, var(--bg-secondary))',
                    border: isBright ? `1px solid color-mix(in srgb, ${cls.color} 30%, var(--bg-tertiary))` : '1px solid var(--bg-tertiary)',
                  }}
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-lg text-text-primary leading-tight">{cls.courseName}</h4>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: cls.color }} />
                  </div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-text-secondary mt-auto pt-2">
                    <Clock size={14} />
                    {cls.startTime} - {cls.endTime}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
         <Link to="/timer" className="card shadow-premium hover-lift p-8 rounded-3xl group no-underline relative overflow-hidden border border-bg-tertiary bg-bg-secondary">
           <div className="absolute -right-6 -bottom-6 opacity-5 group-hover:opacity-10 transition-opacity">
             <Clock size={160} />
           </div>
           <div className="relative z-10">
             <h3 className="text-2xl mb-3 font-bold flex items-center gap-3 text-text-primary">
               <div className="p-3 bg-accent-primary/10 text-accent-primary rounded-xl group-hover:bg-accent-primary group-hover:text-white transition-all shadow-sm">
                 <Play size={24} fill="currentColor" />
               </div>
               Focus Session
             </h3>
             <p className="text-text-secondary font-medium leading-relaxed max-w-[85%] text-lg">Launch the study timer, block distractions, and track your deep work.</p>
           </div>
         </Link>
         
         <Link to="/tasks" className="card shadow-premium hover-lift p-8 rounded-3xl group no-underline relative overflow-hidden border border-bg-tertiary bg-bg-secondary">
           <div className="absolute -right-6 -bottom-6 opacity-5 group-hover:opacity-10 transition-opacity">
             <CheckCircle2 size={160} />
           </div>
           <div className="relative z-10">
             <h3 className="text-2xl mb-3 font-bold flex items-center gap-3 text-text-primary">
               <div className="p-3 bg-success/10 text-success rounded-xl group-hover:bg-success group-hover:text-white transition-all shadow-sm">
                 <CheckCircle2 size={24} />
               </div>
               Task Backlog
             </h3>
             <p className="text-text-secondary font-medium leading-relaxed max-w-[85%] text-lg">Review past incomplete tasks and check off your weekly goals.</p>
           </div>
         </Link>
      </div>

    </div>
  );
}
