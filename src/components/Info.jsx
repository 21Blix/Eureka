import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Shield,
  FileText,
  UserCog,
  Trash2,
  AlertTriangle,
  ArrowLeft,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Compass,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PageHeader from './PageHeader';
import EurekaLogo from './EurekaLogo';
import { LEGAL_META } from './legal-meta';
import {
  PrivacyPolicyContent,
  TermsOfServiceContent,
} from './legal-content';
import './info.css';

function DeleteAccountModal({ open, email, busy, error, onConfirm, onCancel }) {
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setConfirmText('');
      setShowPassword(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !busy) onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const canSubmit = password.length > 0 && confirmText.trim().toUpperCase() === 'DELETE' && !busy;

  function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    onConfirm(password);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      onClick={() => { if (!busy) onCancel(); }}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 id="delete-account-title" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              Delete Account Permanently
            </h3>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              This permanently removes <strong style={{ color: 'var(--text-primary)' }}>{email}</strong> and
              all synced courses, timetables, tasks, semesters, and study sessions. This cannot be undone.
            </p>
          </div>
        </div>

        {error && (
          <div className="status-banner status-banner-error" role="alert" style={{ marginBottom: '1rem' }}>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="auth-field">
            <label htmlFor="delete-account-password" className="form-label">
              Confirm your password
            </label>
            <div className="auth-password-wrap">
              <input
                id="delete-account-password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                autoComplete="current-password"
                placeholder="Enter current password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="delete-account-confirm" className="form-label">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              id="delete-account-confirm"
              type="text"
              className="form-input"
              placeholder="DELETE"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={busy}
              required
            />
          </div>

          <div className="modal-actions" style={{ marginTop: '0.4rem' }}>
            <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={!canSubmit}>
              {busy ? 'Deleting Account…' : 'Delete Everything'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Info() {
  const { currentUser, deleteAccount } = useAuth();
  const outletContext = useOutletContext();
  const restartWalkthrough = outletContext?.restartWalkthrough;
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const rawTab = searchParams.get('tab');
  const activeTab = rawTab === 'terms' || rawTab === 'account' ? rawTab : 'privacy';

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (location.hash === '#cookies' && activeTab === 'privacy') {
      const el = document.getElementById('cookies');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, activeTab]);

  function selectTab(next) {
    setSearchParams(next === 'privacy' ? {} : { tab: next }, { replace: true });
  }

  async function handleConfirmDelete(password) {
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteAccount(password);
      navigate('/login', { replace: true, state: { accountDeleted: true } });
    } catch (err) {
      console.error('Failed to delete account', err);
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setDeleteError('Incorrect password. Please try again.');
      } else if (code === 'auth/too-many-requests') {
        setDeleteError('Too many attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setDeleteError('Network error. Please check your connection and try again.');
      } else {
        setDeleteError(
          `Could not complete account deletion right now. Please retry or email ${LEGAL_META.contactEmail}.`
        );
      }
      setDeleting(false);
    }
  }

  return (
    <div className="page-shell animate-fade-in">
      <PageHeader
        title="Info & Legal"
        subtitle="Privacy Policy, Cookies & Local Storage, Terms of Service, and Account Data Controls"
      />

      <div className="info-tabs" role="tablist" aria-label="Info sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'privacy'}
          className={`info-tab-btn ${activeTab === 'privacy' ? 'active' : ''}`}
          onClick={() => selectTab('privacy')}
        >
          <Shield size={16} />
          <span>Privacy &amp; Cookies</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'terms'}
          className={`info-tab-btn ${activeTab === 'terms' ? 'active' : ''}`}
          onClick={() => selectTab('terms')}
        >
          <FileText size={16} />
          <span>Terms of Service</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'account'}
          className={`info-tab-btn ${activeTab === 'account' ? 'active' : ''}`}
          onClick={() => selectTab('account')}
        >
          <UserCog size={16} />
          <span>Account &amp; Data</span>
        </button>
      </div>

      {activeTab === 'privacy' && (
        <div className="card legal-card">
          <PrivacyPolicyContent onJumpToAccount={() => selectTab('account')} />
        </div>
      )}

      {activeTab === 'terms' && (
        <div className="card legal-card">
          <TermsOfServiceContent />
        </div>
      )}

      {activeTab === 'account' && (
        <div className="info-account-grid">
          <section className="card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.35rem' }}>App &amp; Contact Details</h2>
            <p className="text-muted" style={{ fontSize: '0.88rem' }}>
              Eureka is an independent study manager built by {LEGAL_META.operator}.
            </p>
            <div className="info-meta-list">
              <div className="info-meta-item">
                <span className="info-meta-label">Signed-in Email</span>
                <span className="info-meta-value">{currentUser?.email || '—'}</span>
              </div>
              <div className="info-meta-item">
                <span className="info-meta-label">Website</span>
                <span className="info-meta-value">{LEGAL_META.host}</span>
              </div>
              <div className="info-meta-item">
                <span className="info-meta-label">Privacy &amp; Support</span>
                <span className="info-meta-value">
                  <a href={`mailto:${LEGAL_META.contactEmail}`} className="legal-link">
                    {LEGAL_META.contactEmail}
                  </a>
                </span>
              </div>
            </div>
          </section>

          {restartWalkthrough && (
            <section className="card info-walkthrough-card">
              <div className="info-walkthrough-copy">
                <div className="info-walkthrough-icon" aria-hidden="true">
                  <Compass size={19} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.05rem', marginBottom: '0.25rem' }}>App Walkthrough</h2>
                  <p className="text-muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
                    Need a quick refresher on courses, timetable, presets, weekly tasks, study timer, or analytics?
                    Replay the guided tour anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={restartWalkthrough}
              >
                <Compass size={16} />
                <span>Restart Walkthrough</span>
              </button>
            </section>
          )}

          <section className="card danger-zone-card">
            <div className="danger-zone-header">
              <div className="danger-zone-icon" aria-hidden="true">
                <Trash2 size={19} />
              </div>
              <div>
                <h2 className="danger-zone-title">Delete Account &amp; All Data</h2>
                <p className="danger-zone-desc">
                  Permanently delete your Eureka account along with all courses, timetables, weekly
                  tasks, study timer logs, semesters, and local presets stored for this account.
                  This action cannot be reversed.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setDeleteError('');
                setDeleteOpen(true);
              }}
            >
              <Trash2 size={16} />
              <span>Delete Account</span>
            </button>
          </section>
        </div>
      )}

      <DeleteAccountModal
        open={deleteOpen}
        email={currentUser?.email || ''}
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}

export function PublicLegalPage({ docType }) {
  const { currentUser } = useAuth();
  const location = useLocation();
  const [theme, setTheme] = useState(() => {
    const t = localStorage.getItem('eureka-theme') || 'light';
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    return t;
  });

  useEffect(() => {
    if (location.hash === '#cookies' && docType === 'privacy') {
      const el = document.getElementById('cookies');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, docType]);

  function toggleTheme() {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (next === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('eureka-theme', next);
      return next;
    });
  }

  const isPrivacy = docType === 'privacy';

  return (
    <div className="public-legal-shell">
      <div className="public-legal-inner">
        <header className="public-legal-topbar">
          <Link to={currentUser ? '/' : '/login'} className="public-legal-brand">
            <EurekaLogo size={32} />
            <span>{LEGAL_META.appName}</span>
          </Link>

          <div className="public-legal-actions">
            <Link
              to={isPrivacy ? '/terms' : '/privacy'}
              className="btn btn-secondary btn-sm"
            >
              {isPrivacy ? 'Terms of Service' : 'Privacy Policy'}
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            >
              {theme === 'light' ? <><Moon size={14} /> Dark</> : <><Sun size={14} /> Light</>}
            </button>
            <Link to={currentUser ? '/info' : '/login'} className="btn btn-primary btn-sm">
              <ArrowLeft size={14} />
              <span>{currentUser ? 'Back to App' : 'Sign In'}</span>
            </Link>
          </div>
        </header>

        <PageHeader
          title={isPrivacy ? 'Privacy Policy & Cookies' : 'Terms of Service'}
          subtitle={
            isPrivacy
              ? `How ${LEGAL_META.appName} handles your account, study data, and browser storage`
              : `Terms governing your use of ${LEGAL_META.appName} (${LEGAL_META.host})`
          }
        />

        <div className="card">
          {isPrivacy ? <PrivacyPolicyContent /> : <TermsOfServiceContent />}
        </div>
      </div>
    </div>
  );
}
