import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, UserPlus, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import EurekaLogo from './EurekaLogo';
import './info.css';

function mapAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and retry.';
    default:
      return 'Unable to authenticate right now. Please try again.';
  }
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState(() => {
    const t = localStorage.getItem('eureka-theme') || 'light';
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    return t;
  });

  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = location.state?.from;
  const redirectTo = typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//') ? rawFrom : '/';
  const isPresetInvite = redirectTo.startsWith('/presets');
  const accountDeleted = Boolean(location.state?.accountDeleted);

  function toggleTheme() {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (next === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('eureka-theme', next);
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await signup(email, password);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      console.error(err);
      setError(mapAuthError(err));
    }

    setLoading(false);
  }

  return (
    <div className="auth-container">
      <button
        type="button"
        className="btn btn-secondary btn-sm auth-theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
      >
        {theme === 'light' ? <><Moon size={15} /> Dark</> : <><Sun size={15} /> Light</>}
      </button>

      <div className="card auth-card animate-fade-in">
        <div className="auth-header">
          <div className="auth-logo-badge" aria-hidden="true">
            <EurekaLogo size={54} />
          </div>
          <h1 className="auth-title">Eureka</h1>
          <p className="auth-subtitle">
            {isLogin ? 'Welcome back, ready to study?' : 'Create an account to track your studies'}
          </p>
        </div>

        {accountDeleted && (
          <div className="status-banner status-banner-success" role="status" style={{ marginBottom: '1rem' }}>
            <span>Your account and all associated study data have been permanently deleted.</span>
          </div>
        )}

        {isPresetInvite && (
          <div className="status-banner status-banner-success" role="status" style={{ marginBottom: '1rem' }}>
            <span>Sign in or create an account to preview and import your shared course preset.</span>
          </div>
        )}

        {error && (
          <div className="status-banner status-banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <label htmlFor="auth-email" className="form-label">Email address</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              className="form-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password" className="form-label">Password</label>
            <div className="auth-password-wrap">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {!isLogin && (
              <span className="auth-hint">Use at least 6 characters.</span>
            )}
          </div>

          {!isLogin && (
            <p className="auth-legal-notice">
              By creating an account, you confirm you are at least 13 years old (with parent/guardian
              permission if under the legal age in your country) and agree to our{' '}
              <Link to="/terms" className="legal-link">Terms of Service</Link> and{' '}
              <Link to="/privacy" className="legal-link">Privacy Policy</Link>.
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary w-full"
            style={{ marginTop: '0.35rem', padding: '0.78rem 1.25rem' }}
            disabled={loading}
          >
            {loading ? (
              isLogin ? 'Signing In…' : 'Creating Account…'
            ) : isLogin ? (
              <><LogIn size={17} /> Sign In</>
            ) : (
              <><UserPlus size={17} /> Sign Up</>
            )}
          </button>
        </form>

        <div className="auth-footer">
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            className="auth-switch-btn"
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
          >
            {isLogin ? 'Sign Up' : 'Sign In'}
          </button>
        </div>

        <div className="auth-legal-links">
          <Link to="/privacy">Privacy Policy</Link>
          <span aria-hidden="true">·</span>
          <Link to="/privacy#cookies">Cookies</Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms">Terms of Service</Link>
        </div>
      </div>
    </div>
  );
}
