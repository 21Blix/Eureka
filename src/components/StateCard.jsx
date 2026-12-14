import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function StateCard({
  variant = 'loading', // 'loading' | 'error' | 'empty'
  title,
  message,
  icon,
  action,
  compact = false,
}) {
  const isError = variant === 'error';
  const isLoading = variant === 'loading';

  return (
    <div
      className={`state-card ${compact ? 'state-card-compact' : ''}`}
      role={isError ? 'alert' : isLoading ? 'status' : undefined}
    >
      {isLoading ? (
        <div className="state-spinner" aria-hidden="true" />
      ) : (
        <div className={`state-card-icon ${isError ? 'error' : ''}`} aria-hidden="true">
          {icon || (isError ? <AlertTriangle size={20} /> : null)}
        </div>
      )}
      {title && <h2 className="state-card-title">{title}</h2>}
      {message && <p className="state-card-body">{message}</p>}
      {action && <div style={{ marginTop: '0.25rem' }}>{action}</div>}
    </div>
  );
}
