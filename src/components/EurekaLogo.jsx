import React from 'react';

export default function EurekaLogo({ size = 32, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      fill="none"
      className={`eureka-logo-svg ${className}`.trim()}
      aria-hidden="true"
    >
      <rect
        className="eureka-logo-bg"
        x="2"
        y="2"
        width="124"
        height="124"
        rx="28"
        strokeWidth="2.5"
      />
      <g transform="translate(64 64) scale(1.12) translate(-64 -66)">
        <path
          d="M 58.5 82.5 C 58.5 72.5, 55.8 64.5, 52.2 57.8"
          stroke="var(--accent-primary)"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d="M 69.5 82.5 C 69.5 72.5, 72.2 64.5, 75.8 57.8"
          stroke="var(--accent-primary)"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d="M 48.5 58.2 C 55.8 60.0, 72.0 50.8, 70.8 44.8 C 69.6 38.8, 60.2 39.4, 58.6 51.2 C 57.0 63.0, 71.0 66.2, 79.2 56.6"
          stroke="var(--accent-primary)"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="eureka-logo-stroke"
          d="M 50 84 C 50 74.5, 36 68.5, 36 51.5 A 28 28 0 1 1 92 51.5 C 92 68.5, 78 74.5, 78 84 Z"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path className="eureka-logo-stroke" d="M 51 92.5 H 77" strokeWidth="5" strokeLinecap="round" />
        <path className="eureka-logo-stroke" d="M 53.5 100.5 H 74.5" strokeWidth="5" strokeLinecap="round" />
        <path
          className="eureka-logo-cap"
          d="M 59 107.5 Q 64 111.5 69 107.5 Z"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
