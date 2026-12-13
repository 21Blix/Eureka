import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Library,
  Loader2,
  Play,
  RotateCw,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import './semester-gate.css';

const MIGRATION_STEPS = [
  { key: 'courses', label: 'Courses', icon: Library },
  { key: 'tasks', label: 'Weekly tasks', icon: CheckSquare },
  { key: 'timetable', label: 'Timetable', icon: Calendar },
  { key: 'study_sessions', label: 'Study sessions', icon: Timer },
];

export function SemesterSetupScreen({ migrationStep = 0, resuming, error, onResume }) {
  const clampedStep = Math.max(0, Math.min(migrationStep, MIGRATION_STEPS.length));
  const progressPercent = Math.min(
    100,
    Math.round(((clampedStep + (resuming ? 0.35 : 0.15)) / MIGRATION_STEPS.length) * 100)
  );

  const statusTone = error ? 'is-error' : resuming ? 'is-active' : '';
  const statusText = error ? 'Action needed' : resuming ? 'In progress' : 'Paused';

  return (
    <main className="semester-gate">
      <section className="semester-gate-card" aria-labelledby="semester-setup-heading">
        <div className="semester-gate-progress-track" aria-hidden="true">
          <div
            className={`semester-gate-progress-fill ${resuming ? 'is-active' : ''}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="semester-gate-body">
          <div className="semester-gate-header">
            <div className="semester-gate-brand">
              <div className="semester-gate-logo" aria-hidden="true">
                <BookOpen size={17} color="white" strokeWidth={2.2} />
              </div>
              <span className="semester-gate-wordmark">Eureka</span>
            </div>

            <span className={`semester-gate-status ${statusTone}`} role="status" aria-live="polite">
              <span className="semester-gate-dot" aria-hidden="true" />
              {statusText}
            </span>
          </div>

          <div className="semester-gate-intro">
            <h1 id="semester-setup-heading" className="semester-gate-title">
              Setting up your semester
            </h1>
            <p className="semester-gate-desc">
              Organizing your existing courses, tasks, timetable, and study sessions. Your progress is saved between batches.
            </p>
          </div>

          <ol className="semester-steps" aria-label="Semester setup steps">
            {MIGRATION_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isDone = index < clampedStep;
              const isCurrent = index === clampedStep;

              return (
                <li
                  key={step.key}
                  className={`semester-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <div className="semester-step-left">
                    <span className="semester-step-icon" aria-hidden="true">
                      <Icon size={15} strokeWidth={2} />
                    </span>
                    <span className="semester-step-label">{step.label}</span>
                  </div>

                  <span className="semester-step-state">
                    {isDone ? (
                      <>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>Done</span>
                      </>
                    ) : isCurrent ? (
                      resuming ? (
                        <>
                          <Loader2 size={14} className="semester-spin" aria-hidden="true" />
                          <span>Syncing…</span>
                        </>
                      ) : (
                        <span>Ready</span>
                      )
                    ) : (
                      <span>Queued</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          {error && (
            <div className="semester-gate-alert" role="alert">
              <AlertCircle size={17} className="semester-gate-alert-icon" aria-hidden="true" />
              <span>{error.message || 'Setup paused unexpectedly. Try resuming below.'}</span>
            </div>
          )}

          <div className="semester-gate-actions">
            <button
              type="button"
              className="btn btn-primary semester-gate-btn"
              disabled={resuming}
              onClick={onResume}
            >
              {resuming ? (
                <>
                  <Loader2 size={16} className="semester-spin" aria-hidden="true" />
                  <span>Setting up…</span>
                </>
              ) : error ? (
                <>
                  <RotateCw size={16} aria-hidden="true" />
                  <span>Retry setup</span>
                </>
              ) : (
                <>
                  <Play size={16} aria-hidden="true" />
                  <span>Resume setup</span>
                </>
              )}
            </button>

            <p className="semester-gate-footnote">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Completed batches are saved and won’t be repeated.</span>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

export function SemesterLoadingScreen() {
  return (
    <main className="semester-gate">
      <section className="semester-gate-card semester-gate-loading" aria-label="Loading semester">
        <div className="semester-gate-brand">
          <div className="semester-gate-logo" aria-hidden="true">
            <BookOpen size={17} color="white" strokeWidth={2.2} />
          </div>
          <span className="semester-gate-wordmark">Eureka</span>
        </div>

        <div className="semester-gate-spinner-ring" aria-hidden="true">
          <Loader2 size={22} className="semester-spin" />
        </div>

        <p className="semester-gate-desc" role="status">
          Loading semester…
        </p>
      </section>
    </main>
  );
}

export function SemesterErrorScreen({ error, onRetry }) {
  return (
    <main className="semester-gate">
      <section className="semester-gate-card" aria-labelledby="semester-error-heading">
        <div className="semester-gate-body">
          <div className="semester-gate-header">
            <div className="semester-gate-brand">
              <div className="semester-gate-logo" aria-hidden="true">
                <BookOpen size={17} color="white" strokeWidth={2.2} />
              </div>
              <span className="semester-gate-wordmark">Eureka</span>
            </div>

            <span className="semester-gate-status is-error">
              <span className="semester-gate-dot" aria-hidden="true" />
              Error
            </span>
          </div>

          <div className="semester-gate-intro">
            <h1 id="semester-error-heading" className="semester-gate-title">
              Couldn’t load your semester
            </h1>
            <p className="semester-gate-desc">
              Something went wrong while connecting to your semester data.
            </p>
          </div>

          {error?.message && (
            <div className="semester-gate-alert" role="alert">
              <AlertCircle size={17} className="semester-gate-alert-icon" aria-hidden="true" />
              <span>{error.message}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary semester-gate-btn"
            onClick={onRetry}
          >
            <RotateCw size={16} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      </section>
    </main>
  );
}
