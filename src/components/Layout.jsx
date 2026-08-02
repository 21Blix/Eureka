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

        <div className="mt-auto pt-6 border-t border-bg-tertiary flex flex-col gap-1">
          <div className="px-4 py-3 mb-2 text-xs font-mono text-text-secondary uppercase tracking-wider truncate">
            {currentUser?.email}
          </div>
          
          <button 
            onClick={toggleTheme}
            className="hidden md:flex items-center gap-4 px-4 py-3 w-full text-text-secondary hover:text-text-primary transition-all cursor-pointer bg-transparent border-none text-left font-medium"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
          
          <button 
            onClick={handleLogout}
            className="flex items-center gap-4 px-4 py-3 w-full text-text-secondary hover:text-danger transition-all cursor-pointer bg-transparent border-none text-left font-medium"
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
