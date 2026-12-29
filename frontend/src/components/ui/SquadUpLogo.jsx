import { useId } from 'react';

const SIZE_CONFIG = {
  sm: { icon: 26, fontSize: '0.98rem', gap: 9 },
  md: { icon: 30, fontSize: '1.05rem', gap: 10 },
  lg: { icon: 36, fontSize: '1.3rem', gap: 11 },
};

/**
 * Brand mark and wordmark for SquadUp, styled for the SF Pro minimal design system.
 */
export default function SquadUpLogo({ size = 'md', showWordmark = true }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `squadup-bg-${uid}`;
  const rimId = `squadup-rim-${uid}`;
  const config = SIZE_CONFIG[size] || SIZE_CONFIG.md;

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: config.gap, userSelect: 'none' }}>
      <svg
        width={config.icon}
        height={config.icon}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{
          flexShrink: 0,
          display: 'block',
          filter: 'drop-shadow(0 2px 6px rgba(10, 132, 255, 0.22))',
        }}
      >
        <defs>
          <linearGradient id={bgId} x1="2" y1="0" x2="30" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2997FF" />
            <stop offset="50%" stopColor="#0A84FF" />
            <stop offset="100%" stopColor="#005EC4" />
          </linearGradient>
          <linearGradient id={rimId} x1="16" y1="0" x2="16" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill={`url(#${bgId})`} />
        <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke={`url(#${rimId})`} />
        <path
          d="M21.8 7.5H11.2A4.2 4.2 0 0 0 7 11.7V13.5A4.2 4.2 0 0 0 11.2 17.7H13.4L16.8 14.3H11.4A1 1 0 0 1 10.4 13.3V11.9A1 1 0 0 1 11.4 10.9H21.8A1.7 1.7 0 0 0 21.8 7.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M10.2 24.5H20.8A4.2 4.2 0 0 0 25 20.3V18.5A4.2 4.2 0 0 0 20.8 14.3H18.6L15.2 17.7H20.6A1 1 0 0 1 21.6 18.7V20.1A1 1 0 0 1 20.6 21.1H10.2A1.7 1.7 0 0 0 10.2 24.5Z"
          fill="#D6ECFF"
        />
      </svg>

      {showWordmark && (
        <span
          style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 600,
            fontSize: config.fontSize,
            letterSpacing: '-0.024em',
            lineHeight: 1,
            color: 'var(--text-primary)',
            whiteSpace: 'nowrap',
          }}
        >
          SquadUp
        </span>
      )}
    </span>
  );
}
