import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { startOfWeek, endOfWeek, format, parseISO } from 'date-fns';

export default function Analytics() {
  const { currentUser } = useAuth();
  const [sessionData, setSessionData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, [currentUser]);

  async function fetchSessions() {
    setLoading(true);
    try {
      // Fetch all sessions (in a real app, you might want to paginate or filter by date range)
      const q = query(collection(db, 'study_sessions'), where('userId', '==', currentUser.uid));
      const snap = await getDocs(q);
      
      const currentStart = startOfWeek(new Date(), { weekStartsOn: 1 });
      const currentEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
      
      const aggregated = {};
      let totalTime = 0;

      snap.forEach(doc => {
        const data = doc.data();
        const sessionDate = parseISO(data.date);
        
        // Only count this week for the chart
        if (sessionDate >= currentStart && sessionDate <= currentEnd) {
          const course = data.courseName;
          if (!aggregated[course]) aggregated[course] = 0;
          aggregated[course] += data.durationSeconds;
          totalTime += data.durationSeconds;
        }
      });

      const chartData = Object.keys(aggregated).map(course => ({
        name: course,
        hours: Number((aggregated[course] / 3600).toFixed(2)) // Convert to hours
      })).sort((a, b) => b.hours - a.hours);

      setSessionData(chartData);
    } catch (error) {
      console.error("Error fetching analytics", error);
    }
    setLoading(false);
  }

  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b'];

  return (
    <div className="animate-fade-in">
      <h1 className="text-3xl mb-1">Study Analytics</h1>
      <p className="text-muted mb-8">Your study distribution for this week</p>

      {loading ? (
        <div className="text-muted">Loading analytics...</div>
      ) : sessionData.length === 0 ? (
        <div className="card text-center py-12 text-muted">
          <p>No study sessions recorded this week.</p>
          <p className="text-sm">Head over to the Study Timer to track your first session!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card">
            <h3 className="text-xl mb-6">Time per Course (Hours)</h3>
            <div className="w-full h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionData}>
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip 
                    cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    contentStyle={{ backgroundColor: '#1a1d27', borderColor: '#252a38', borderRadius: '8px' }}
                  />
                  <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                    {sessionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div className="card text-center flex flex-col justify-center py-8">
              <h4 className="text-muted mb-2">Total Study Time</h4>
              <div className="text-4xl font-bold text-gradient">
                {sessionData.reduce((acc, curr) => acc + curr.hours, 0).toFixed(1)} <span className="text-xl text-muted">hrs</span>
              </div>
            </div>
            
            <div className="card">
              <h4 className="text-lg mb-4">Breakdown</h4>
              <div className="list-container">
                {sessionData.map((data, idx) => (
                  <div key={data.name} className="flex justify-between items-center py-2 border-b border-bg-tertiary last:border-0">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[idx % colors.length] }}></div>
                      <span>{data.name}</span>
                    </div>
                    <span className="font-semibold">{data.hours}h</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
