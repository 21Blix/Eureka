import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid, Legend } from 'recharts';
import { startOfWeek, format, parseISO } from 'date-fns';

export default function Analytics() {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  
  const [allWeeks, setAllWeeks] = useState([]);
  const [selectedWeek, setSelectedWeek] = useState('');
  
  const [trendData, setTrendData] = useState([]);
  const [courseData, setCourseData] = useState([]);

  // Raw data store to re-calculate course breakdown on week change
  const [rawData, setRawData] = useState([]);

  useEffect(() => {
    fetchSessions();
  }, [currentUser]);

  useEffect(() => {
    if (selectedWeek && rawData.length > 0) {
      calculateCourseData(selectedWeek, rawData);
    }
  }, [selectedWeek, rawData]);

  async function fetchSessions() {
    setLoading(true);
    try {
      const q = query(collection(db, 'study_sessions'), where('userId', '==', currentUser.uid));
      const snap = await getDocs(q);
      
      const sessions = [];
      snap.forEach(doc => sessions.push(doc.data()));
      setRawData(sessions);

      // Process Trend Data (Total hours per week)
      const weeklyTotals = {};
      const weeksSet = new Set();

      sessions.forEach(session => {
        const date = parseISO(session.date);
        const weekStart = startOfWeek(date, { weekStartsOn: 1 });
        const weekLabel = `Week of ${format(weekStart, 'MMM do')}`;
        
        weeksSet.add(weekStart.toISOString()); // Store ISO to sort chronologically

        if (!weeklyTotals[weekStart.toISOString()]) {
          weeklyTotals[weekStart.toISOString()] = 0;
        }
        weeklyTotals[weekStart.toISOString()] += session.durationSeconds;
      });

      // Sort weeks chronologically
      const sortedWeeksISO = Array.from(weeksSet).sort((a, b) => new Date(a) - new Date(b));
      
      const formattedWeeks = sortedWeeksISO.map(iso => ({
        iso,
        label: `Week of ${format(parseISO(iso), 'MMM do')}`
      }));
      setAllWeeks(formattedWeeks);

      const trend = sortedWeeksISO.map(iso => ({
        week: `Week of ${format(parseISO(iso), 'MMM do')}`,
        hours: Number((weeklyTotals[iso] / 3600).toFixed(2))
      }));
      
      setTrendData(trend);

      // Default selected week to the most recent one (or current week if empty, handled in UI)
      if (formattedWeeks.length > 0) {
        setSelectedWeek(formattedWeeks[formattedWeeks.length - 1].iso);
      }

    } catch (error) {
      console.error("Error fetching analytics", error);
    }
    setLoading(false);
  }

  function calculateCourseData(weekISO, sessions) {
    const aggregated = {};
    
    sessions.forEach(session => {
      const date = parseISO(session.date);
      const sessionWeekStart = startOfWeek(date, { weekStartsOn: 1 }).toISOString();
      
      if (sessionWeekStart === weekISO) {
        const course = session.courseName;
        if (!aggregated[course]) aggregated[course] = 0;
        aggregated[course] += session.durationSeconds;
      }
    });

    const chartData = Object.keys(aggregated).map(course => ({
      name: course,
      hours: Number((aggregated[course] / 3600).toFixed(2))
    })).sort((a, b) => b.hours - a.hours);

    setCourseData(chartData);
  }

  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#f43f5e'];

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl mb-1">Advanced Analytics</h1>
          <p className="text-muted">Track your study trends and course distribution</p>
        </div>
        
        {allWeeks.length > 0 && (
          <div className="flex items-center gap-3 bg-bg-secondary p-2 rounded-xl border border-bg-tertiary">
            <span className="text-sm text-muted whitespace-nowrap pl-2">Filter by Week:</span>
            <select 
              className="form-select py-1.5 min-w-[180px] bg-bg-primary text-sm m-0 border-transparent"
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
            >
              {allWeeks.map(week => (
                <option key={week.iso} value={week.iso}>{week.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-muted">Loading analytics...</div>
      ) : trendData.length === 0 ? (
        <div className="card text-center py-12 text-muted">
          <p>No study sessions recorded yet.</p>
          <p className="text-sm">Head over to the Study Timer to track your first session!</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          
          {/* Trend Line Chart */}
          <div className="card glass-panel w-full">
            <h3 className="text-xl mb-6">Total Study Time Trend</h3>
            <div className="w-full h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="week" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1a1d27', borderColor: '#252a38', borderRadius: '8px', color: '#fff' }}
                    itemStyle={{ color: '#8b5cf6' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="hours" 
                    stroke="var(--accent-primary)" 
                    strokeWidth={3}
                    dot={{ r: 4, fill: 'var(--bg-primary)', stroke: 'var(--accent-primary)', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: 'var(--accent-primary)', stroke: '#fff' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Bar Chart for Selected Week */}
            <div className="lg:col-span-2 card">
              <h3 className="text-xl mb-6 flex justify-between items-center">
                <span>Course Breakdown (Hours)</span>
              </h3>
              
              {courseData.length === 0 ? (
                <div className="flex items-center justify-center h-64 text-muted">No data for this specific week.</div>
              ) : (
                <div className="w-full h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={courseData} margin={{ top: 5, right: 5, bottom: 25, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="name" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} interval={0} angle={-30} textAnchor="end" />
                      <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <Tooltip 
                        cursor={{fill: 'rgba(255,255,255,0.05)'}}
                        contentStyle={{ backgroundColor: '#1a1d27', borderColor: '#252a38', borderRadius: '8px' }}
                      />
                      <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                        {courseData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            
            {/* Quick Stats for Selected Week */}
            <div className="lg:col-span-1 flex flex-col gap-4">
              <div className="card text-center flex flex-col justify-center py-8 glass-panel border-accent-primary/20">
                <h4 className="text-muted mb-2">Total Time (Selected Week)</h4>
                <div className="text-4xl font-bold text-gradient">
                  {courseData.reduce((acc, curr) => acc + curr.hours, 0).toFixed(1)} <span className="text-xl text-muted">hrs</span>
                </div>
              </div>
              
              <div className="card h-full">
                <h4 className="text-lg mb-4">Distribution</h4>
                <div className="list-container">
                  {courseData.length === 0 && <span className="text-muted text-sm">No data available.</span>}
                  {courseData.map((data, idx) => (
                    <div key={data.name} className="flex justify-between items-center py-2 border-b border-bg-tertiary last:border-0">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[idx % colors.length] }}></div>
                        <span className="text-sm font-medium">{data.name}</span>
                      </div>
                      <span className="font-semibold text-sm">{data.hours}h</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          
        </div>
      )}
    </div>
  );
}
