import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { format, startOfWeek, parse, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CheckCircle2, ChevronRight, Play, Check } from 'lucide-react';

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
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div className="animate-spin-slow">
            <Clock size={32} style={{ color: 'var(--accent-primary)' }} />
          </div>
          <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Loading Dashboard...</span>
        </div>
      </div>
    );
  }

  // 1. Process today's classes from cached timetable
  const todayClasses = timetable
    .filter(cls => cls.day === dayName)
    .map(cls => {
      const courseInfo = courses.find(c => c.id === cls.courseId);
      
      // Calculate live status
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

  // 2. Process tasks statistics for current week
  const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString();
  const currentWeekTasks = tasks.filter(t => t.weekStart === currentStart);
  const pendingTasksCount = currentWeekTasks.filter(t => !t.completed).length;
  const completedTasksCount = currentWeekTasks.filter(t => t.completed).length;

  const totalTasks = pendingTasksCount + completedTasksCount;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasksCount / totalTasks) * 100);

  return (
    <div className="animate-fade-in flex flex-col gap-8 pb-12">
      {/* Header and Zen Quote */}
      <div className="flex flex-col md:flex-row md:items-stretch justify-between gap-6 pb-6 border-b border-bg-tertiary">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h1 className="text-3xl mb-1.5 text-primary font-bold tracking-tight" style={{ fontSize: '2.5rem' }}>Hello there!</h1>
          <p className="text-muted text-lg font-medium tracking-wide">{dayName}, {dateFormatted}</p>
        </div>
        
        {quote && (
          <div className="glass-panel hover-lift shadow-premium p-5 rounded-2xl flex flex-col gap-2 self-start md:self-auto" style={{ maxWidth: '420px', flex: 1 }}>
            <p className="text-sm italic text-text-primary font-medium leading-relaxed">
              "{quote.q}"
            </p>
            <p className="text-xs text-text-secondary text-right font-bold tracking-widest uppercase mt-1">
              — {quote.a}
            </p>
          </div>
        )}
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Quick Stats Grid */}
        <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card shadow-premium hover-lift p-6 flex flex-col gap-4 rounded-2xl" style={{ borderTop: '4px solid var(--warning)' }}>
            <div className="flex items-center justify-between">
              <div className="p-3.5 bg-warning/10 text-warning rounded-2xl">
                <AlertCircle size={28} />
              </div>
              <h3 className="text-4xl font-extrabold text-text-primary">{pendingTasksCount}</h3>
            </div>
            <p className="text-muted text-sm font-bold uppercase tracking-wider">Pending Tasks</p>
          </div>
          
          <div className="card shadow-premium hover-lift p-6 flex flex-col gap-4 rounded-2xl" style={{ borderTop: '4px solid var(--success)' }}>
            <div className="flex items-center justify-between">
              <div className="p-3.5 bg-success/10 text-success rounded-2xl">
                <CheckCircle2 size={28} />
              </div>
              <h3 className="text-4xl font-extrabold text-text-primary">{completedTasksCount}</h3>
            </div>
            <p className="text-muted text-sm font-bold uppercase tracking-wider">Completed Tasks</p>
          </div>
          
          <div className="card shadow-premium hover-lift p-6 flex flex-col justify-between gap-3 rounded-2xl" style={{ borderTop: '4px solid var(--accent-primary)' }}>
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted font-bold uppercase tracking-wider">Weekly Progress</span>
              <span className="font-extrabold text-accent-primary text-xl">{progressPercent}%</span>
            </div>
            <div className="w-full bg-bg-tertiary rounded-full h-3 mt-auto overflow-hidden">
              <div 
                className="h-3 rounded-full transition-all duration-1000 ease-out" 
                style={{ width: `${progressPercent}%`, background: 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))' }}
              ></div>
            </div>
          </div>
        </div>

        {/* Today's Classes */}
        <div className="xl:col-span-2 flex flex-col h-full">
          <div className="flex justify-between items-end mb-5 px-1">
            <h3 className="text-xl font-bold flex items-center gap-2.5 text-text-primary tracking-tight">
              <div className="p-2 bg-bg-secondary rounded-xl border border-bg-tertiary">
                <BookOpen size={20} className="text-accent-secondary" /> 
              </div>
              Today's Schedule
            </h3>
            <Link to="/timetable" className="text-sm font-bold text-text-secondary hover:text-accent-primary transition-colors flex items-center gap-1 no-underline bg-bg-secondary px-3 py-1.5 rounded-lg border border-bg-tertiary hover:border-accent-primary/30">
              Manage <ChevronRight size={16} />
            </Link>
          </div>
          
          <div className="card flex-1 shadow-premium rounded-2xl p-6 border border-bg-tertiary/50">
            {todayClasses.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-16 text-muted border-2 border-dashed border-bg-tertiary rounded-xl">
                <div className="w-16 h-16 mb-4 rounded-full bg-bg-secondary flex items-center justify-center">
                  <span className="text-2xl">🎉</span>
                </div>
                <p className="font-bold text-lg text-text-primary mb-1">No classes today!</p>
                <p className="text-sm text-text-secondary">Enjoy your free time or focus on pending tasks.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {todayClasses.map(cls => (
                  <div 
                    key={cls.id} 
                    className="p-5 rounded-xl border border-bg-tertiary bg-bg-secondary flex justify-between items-center shadow-sm hover-lift relative overflow-hidden transition-all duration-300"
                    style={{ 
                      opacity: cls.status === 'finished' ? 0.6 : 1,
                      transform: cls.status === 'finished' ? 'scale(0.98)' : 'scale(1)',
                      borderLeft: `5px solid ${cls.color}`,
                      background: cls.isLive ? 'color-mix(in srgb, var(--bg-secondary) 85%, var(--accent-primary) 15%)' : 'var(--bg-secondary)'
                    }}
                  >
                    {/* Live Pulse Effect */}
                    {cls.isLive && (
                      <div className="absolute top-0 right-0 w-24 h-24 bg-accent-primary/20 rounded-full blur-2xl" style={{ transform: 'translate(30%, -30%)' }} />
                    )}

                    <div className="flex flex-col gap-1.5 z-10 relative">
                      <div className="flex items-center gap-2">
                        <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: cls.color, boxShadow: `0 0 8px ${cls.color}80` }} />
                        <h4 className="font-bold text-lg text-text-primary tracking-tight leading-none">{cls.courseName}</h4>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 text-text-secondary text-sm font-semibold">
                          <Clock size={14} />
                          {cls.startTime} - {cls.endTime}
                        </div>
                        
                        {cls.statusMessage && (
                          <div style={{
                            fontSize: '0.75rem', fontWeight: 800, padding: '0.15rem 0.6rem', borderRadius: 999, letterSpacing: '0.04em',
                            color: cls.isLive ? 'white' : cls.status === 'finished' ? 'var(--text-secondary)' : cls.color,
                            background: cls.isLive ? 'var(--danger)' : cls.status === 'finished' ? 'var(--bg-tertiary)' : `color-mix(in srgb, ${cls.color} 15%, transparent)`
                          }}>
                            {cls.isLive ? (
                              <span className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" /> {cls.statusMessage}
                              </span>
                            ) : cls.statusMessage}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Indicator Icon */}
                    <div className="z-10 bg-bg-primary p-2.5 rounded-full border border-bg-tertiary shadow-sm hidden sm:flex">
                      {cls.isLive ? <Play size={18} className="text-danger" fill="currentColor" /> : cls.status === 'finished' ? <Check size={18} className="text-success" /> : <BookOpen size={18} className="text-text-secondary" />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="xl:col-span-1 flex flex-col h-full">
           <div className="flex items-end mb-5 px-1">
             <h3 className="text-xl font-bold text-text-primary tracking-tight">Quick Actions</h3>
           </div>
           
           <div className="flex flex-col gap-4">
             <Link to="/timer" className="card shadow-premium hover-lift p-6 rounded-2xl group no-underline relative overflow-hidden border border-bg-tertiary">
               <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                 <Clock size={120} />
               </div>
               <div className="relative z-10">
                 <h3 className="text-xl mb-2 font-bold flex items-center gap-3 text-text-primary">
                   <div className="p-2 bg-accent-primary/10 text-accent-primary rounded-xl group-hover:bg-accent-primary group-hover:text-white transition-all shadow-sm">
                     <Play size={20} fill="currentColor" />
                   </div>
                   Focus Session
                 </h3>
                 <p className="text-sm text-text-secondary font-medium leading-relaxed max-w-[90%]">Launch the study timer, block distractions, and track your deep work.</p>
               </div>
             </Link>
             
             <Link to="/tasks" className="card shadow-premium hover-lift p-6 rounded-2xl group no-underline relative overflow-hidden border border-bg-tertiary">
               <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
                 <CheckCircle2 size={120} />
               </div>
               <div className="relative z-10">
                 <h3 className="text-xl mb-2 font-bold flex items-center gap-3 text-text-primary">
                   <div className="p-2 bg-success/10 text-success rounded-xl group-hover:bg-success group-hover:text-white transition-all shadow-sm">
                     <CheckCircle2 size={20} />
                   </div>
                   Task Backlog
                 </h3>
                 <p className="text-sm text-text-secondary font-medium leading-relaxed max-w-[90%]">Review past incomplete tasks and check off your weekly goals.</p>
               </div>
             </Link>
           </div>
        </div>

      </div>
    </div>
  );
}
