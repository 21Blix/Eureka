import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Calendar, 
  CheckSquare, 
  Timer, 
  BarChart2, 
  LogOut,
  BookOpen,
  Menu,
  X,
  Sun,
  Moon
} from 'lucide-react';

export default function Layout() {
  const { logout, currentUser } = useAuth();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('eureka-theme') || 'light');

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem('eureka-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  }

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Timetable', path: '/timetable', icon: Calendar },
    { name: 'Weekly Tasks', path: '/tasks', icon: CheckSquare },
    { name: 'Study Timer', path: '/timer', icon: Timer },
    { name: 'Analytics', path: '/analytics', icon: BarChart2 },
  ];

  return (
    <div className="app-container">
      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg" style={{ background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' }}>
            <BookOpen size={18} color="white" />
          </div>
          <h2 className="text-xl m-0 text-gradient font-bold tracking-tight">Eureka</h2>
        </div>
        <div className="flex gap-2">
          <button className="btn-icon" onClick={toggleTheme}>
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <button className="btn-icon" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      <div 
        className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      ></div>

      <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="flex items-center justify-between mb-8 px-2">
          <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg" style={{ background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' }}>
            <BookOpen size={18} color="white" />
          </div>
          <h2 className="text-2xl m-0 text-gradient font-bold tracking-tight">Eureka</h2>
          </div>
          {/* Close button for mobile inside sidebar */}
          <button 
            className="btn-icon md:hidden block" 
            onClick={() => setIsSidebarOpen(false)}
            style={{ display: window.innerWidth <= 768 ? 'block' : 'none' }}
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) => 
                `flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                  isActive 
                    ? 'font-semibold shadow-sm' 
                    : 'text-text-secondary hover:bg-bg-tertiary hover:text-text-primary'
                }`
              }
              style={({ isActive }) => isActive ? { backgroundColor: 'var(--bg-tertiary)', color: 'var(--accent-primary)', borderLeft: '4px solid var(--accent-primary)' } : { borderLeft: '4px solid transparent' }}
            >
              <item.icon size={18} />
              {item.name}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-6 border-t border-bg-tertiary flex flex-col gap-2">
          <button 
            onClick={toggleTheme}
            className="hidden md:flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-all cursor-pointer bg-transparent border-none text-left font-medium"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
          
          <div className="px-3 py-2 text-sm text-text-secondary truncate bg-bg-primary rounded-lg border border-bg-tertiary">
            {currentUser?.email}
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-text-secondary hover:bg-danger/10 hover:text-danger transition-all cursor-pointer bg-transparent border-none text-left font-medium"
          >
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
