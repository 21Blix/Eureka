import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Calendar, 
  CheckSquare, 
  Timer, 
  BarChart2, 
  BookOpen,
  Library,
  LogOut,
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
    { name: 'Courses', path: '/courses', icon: Library },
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
          <div className="flex items-center justify-center w-8 h-8 rounded bg-text-primary">
            <BookOpen size={16} color="var(--bg-primary)" />
          </div>
          <h2 className="text-xl m-0 text-text-primary font-bold tracking-tight">Eureka</h2>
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
        <div className="flex items-center justify-between mb-10 px-2">
          <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded bg-text-primary">
            <BookOpen size={16} color="var(--bg-primary)" />
          </div>
          <h2 className="text-xl m-0 text-text-primary font-bold tracking-tight">Eureka</h2>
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
                `flex items-center gap-4 px-4 py-3 transition-all ${
                  isActive 
                    ? 'font-semibold text-text-primary' 
                    : 'text-text-secondary hover:text-text-primary'
                }`
              }
              style={({ isActive }) => isActive ? { borderLeft: '3px solid var(--accent-primary)', marginLeft: '-2px' } : { borderLeft: '3px solid transparent', marginLeft: '-2px' }}
            >
              <item.icon size={18} />
              {item.name}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-bg-tertiary flex flex-col">
          <div className="px-5 py-3 mb-2 flex flex-col gap-1">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider">Account</span>
            <span className="text-sm font-medium text-text-primary truncate">{currentUser?.email}</span>
          </div>
          
          <div className="px-3 pb-4 flex flex-col gap-2">
            <button 
              onClick={toggleTheme}
              className="hidden md:flex items-center justify-between px-4 py-3 w-full rounded-xl text-text-secondary hover:text-text-primary bg-bg-secondary hover:bg-bg-tertiary transition-all cursor-pointer border-none text-left font-medium group shadow-sm"
            >
              <span className="flex items-center gap-3">
                {theme === 'light' ? <Moon size={18} className="text-accent-secondary" /> : <Sun size={18} className="text-warning" />}
                {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              </span>
              <div className={`w-10 h-5 rounded-full relative transition-colors flex items-center px-1 ${theme === 'dark' ? 'bg-accent-primary' : 'bg-[#d1d5db]'}`}>
                <div className="w-3.5 h-3.5 rounded-full bg-white transition-all" style={{ transform: theme === 'dark' ? 'translateX(18px)' : 'translateX(0)' }}></div>
              </div>
            </button>
            
            <button 
              onClick={handleLogout}
              className="flex items-center justify-center gap-3 px-4 py-3 w-full rounded-xl text-danger bg-danger/10 hover:bg-danger hover:text-white transition-all cursor-pointer border-none font-bold shadow-sm"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
