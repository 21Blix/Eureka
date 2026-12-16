import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './info.css';

const COOKIE_DISMISSED_KEY = 'eureka-cookie-notice-dismissed';

export default function CookieBanner() {
  const { currentUser } = useAuth();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(COOKIE_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  function handleDismiss() {
    try {
      localStorage.setItem(COOKIE_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors (e.g., private browsing restrictions)
    }
    setDismissed(true);
  }

  const cookiePolicyHref = currentUser ? '/info?tab=privacy#cookies' : '/privacy#cookies';

  return (
    <aside
      className="cookie-banner animate-fade-in"
      role="region"
      aria-label="Cookie and browser storage notice"
    >
      <div className="cookie-banner-row">
        <Cookie size={18} className="cookie-banner-icon" aria-hidden="true" />
        <p className="cookie-banner-text">
          <strong>Essential storage only:</strong> Eureka uses browser storage for your sign-in
          session, theme, and active timer drafts — no ads or third-party tracking cookies.
        </p>
      </div>
      <div className="cookie-banner-actions">
        <Link to={cookiePolicyHref} className="legal-link" style={{ fontSize: '0.82rem' }}>
          Learn more
        </Link>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleDismiss}>
          Got it
        </button>
      </div>
    </aside>
  );
}
