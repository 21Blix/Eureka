import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Compass,
  Library,
  Share2,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { WALKTHROUGH_STEPS, clampStepIndex } from '../context/walkthrough';
import './walkthrough.css';

const STEP_ICONS = {
  welcome: Sparkles,
  courses: Library,
  timetable: Calendar,
  presets: Share2,
  tasks: CheckSquare,
  timer: Timer,
  analytics: BarChart2,
  done: CheckCircle2,
};

function isElementVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.right > 0 &&
    rect.left < window.innerWidth &&
    rect.bottom > 0 &&
    rect.top < window.innerHeight
  );
}

export default function AppWalkthrough({ open, stepIndex, onStepChange, onFinish }) {
  const navigate = useNavigate();
  const location = useLocation();
  const cardRef = useRef(null);
  const [spotlightRect, setSpotlightRect] = useState(null);
  const [cardPos, setCardPos] = useState(null);

  const safeIndex = clampStepIndex(stepIndex, WALKTHROUGH_STEPS.length);
  const step = WALKTHROUGH_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === WALKTHROUGH_STEPS.length - 1;
  const progressPercent = Math.round(((safeIndex + 1) / WALKTHROUGH_STEPS.length) * 100);
  const StepIcon = STEP_ICONS[step.id] || Compass;

  // Navigate to the step's route so the user sees each real screen in context.
  useEffect(() => {
    if (!open || !step?.route) return;
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [open, step?.route, location.pathname, navigate]);

  // Measure target element & position the tour card without clipping outside viewport.
  useLayoutEffect(() => {
    if (!open) {
      setSpotlightRect(null);
      setCardPos(null);
      return;
    }

    function measure() {
      const isDesktop = window.innerWidth >= 768;
      const targetEl = isDesktop && step?.target ? document.querySelector(step.target) : null;

      if (!targetEl || !isElementVisible(targetEl)) {
        setSpotlightRect(null);
        setCardPos(null);
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      const pad = 4;
      setSpotlightRect({
        top: Math.max(4, rect.top - pad),
        left: Math.max(4, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      });

      const margin = 16;
      const cardWidth = cardRef.current?.offsetWidth || Math.min(420, window.innerWidth - margin * 2);
      const cardHeight = cardRef.current?.offsetHeight || 360;

      // Place card to the right of the sidebar target when there is room.
      let left = rect.right + 20;
      if (left + cardWidth > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - cardWidth - margin);
      }

      const idealTop = rect.top - 20;
      const maxTop = Math.max(margin, window.innerHeight - cardHeight - margin);
      const top = Math.max(margin, Math.min(idealTop, maxTop));

      setCardPos({ top, left });
    }

    measure();
    const rafId = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, safeIndex, step?.target]);

  // Keyboard navigation (Esc, Left, Right).
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) onFinish();
        else onStepChange(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onStepChange(safeIndex - 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isFirst, isLast, safeIndex, onStepChange, onFinish]);

  if (!open) return null;

  const isCentered = !cardPos;

  return (
    <div
      className="walkthrough-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-step-title"
      aria-describedby="walkthrough-step-summary"
    >
      {spotlightRect ? (
        <div
          className="walkthrough-spotlight"
          aria-hidden="true"
          style={{
            top: `${spotlightRect.top}px`,
            left: `${spotlightRect.left}px`,
            width: `${spotlightRect.width}px`,
            height: `${spotlightRect.height}px`,
          }}
        />
      ) : (
        <div className="walkthrough-backdrop" aria-hidden="true" onClick={onFinish} />
      )}

      <div
        ref={cardRef}
        className={`walkthrough-card ${isCentered ? 'is-centered' : ''}`}
        style={isCentered ? undefined : { top: `${cardPos.top}px`, left: `${cardPos.left}px` }}
      >
        <div className="walkthrough-progress-track" aria-hidden="true">
          <div className="walkthrough-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="walkthrough-body">
          <div className="walkthrough-topbar">
            <span className="walkthrough-badge">{step.badge}</span>
            <button
              type="button"
              className="walkthrough-close-btn"
              onClick={onFinish}
              aria-label="Close walkthrough"
              title="Close walkthrough (Esc)"
            >
              <X size={16} />
            </button>
          </div>

          <div className="walkthrough-header">
            <div className="walkthrough-icon" aria-hidden="true">
              <StepIcon size={20} strokeWidth={2} />
            </div>
            <div>
              <h2 id="walkthrough-step-title" className="walkthrough-title">
                {step.title}
              </h2>
              <p className="walkthrough-step-meta">
                Step {safeIndex + 1} of {WALKTHROUGH_STEPS.length}
              </p>
            </div>
          </div>

          <p id="walkthrough-step-summary" className="walkthrough-summary">
            {step.summary}
          </p>

          {step.tips?.length > 0 && (
            <ul className="walkthrough-tips">
              {step.tips.map((tip) => (
                <li key={tip} className="walkthrough-tip">
                  <span className="walkthrough-tip-dot" aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="walkthrough-dots" role="tablist" aria-label="Walkthrough steps">
            {WALKTHROUGH_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                className={`walkthrough-dot ${
                  idx === safeIndex ? 'is-active' : idx < safeIndex ? 'is-visited' : ''
                }`}
                onClick={() => onStepChange(idx)}
              />
            ))}
          </div>

          <div className="walkthrough-footer">
            {!isLast ? (
              <button type="button" className="walkthrough-skip-btn" onClick={onFinish}>
                Skip tour
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onFinish();
                  navigate('/courses');
                }}
              >
                <Library size={14} />
                <span>Add First Course</span>
              </button>
            )}

            <div className="walkthrough-nav-actions">
              {!isFirst && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onStepChange(safeIndex - 1)}
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
              )}

              {isLast ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={onFinish}>
                  <span>Start Exploring</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onStepChange(safeIndex + 1)}
                >
                  <span>{isFirst ? 'Start Tour' : 'Next'}</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
