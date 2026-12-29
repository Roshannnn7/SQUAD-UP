// Progress Ring — animated SVG circle for XP/skill levels
export function ProgressRing({ value = 0, max = 100, size = 80, strokeWidth = 6, color = 'var(--primary)', label, sublabel }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(value / max, 1);
  const offset = circumference * (1 - progress);

  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke="var(--bg-tertiary)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4,0,0.2,1)', filter: `drop-shadow(0 0 4px ${color}66)` }}
        />
      </svg>
      {label && (
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: size * 0.2, color: 'var(--text-primary)', lineHeight: 1 }}>{label}</div>
          {sublabel && <div style={{ fontSize: size * 0.14, color: 'var(--text-muted)' }}>{sublabel}</div>}
        </div>
      )}
    </div>
  );
}

// Progress Bar — horizontal
export function ProgressBar({ value = 0, max = 100, color, height = 6, showLabel = false }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div>
      <div className="progress-bar" style={{ height }}>
        <div
          className="progress-bar-fill"
          style={{
            width: `${pct}%`,
            background: color || 'linear-gradient(90deg, var(--primary), var(--secondary))',
          }}
        />
      </div>
      {showLabel && (
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4, textAlign: 'right' }}>{Math.round(pct)}%</div>
      )}
    </div>
  );
}

// Skeleton Loader
export function Skeleton({ width = '100%', height = 20, borderRadius = 8, style = {} }) {
  return (
    <div
      className="skeleton"
      style={{ width, height, borderRadius, ...style }}
    />
  );
}

// Badge
export function Badge({ children, variant = 'primary', size = 'md', dot = false }) {
  const variantClass = {
    primary: 'badge-primary',
    secondary: 'badge-secondary',
    accent: 'badge-accent',
    gold: 'badge-gold',
  }[variant] || 'badge-primary';

  const fontSize = size === 'sm' ? '0.6875rem' : '0.75rem';
  const padding = size === 'sm' ? '2px 7px' : '4px 10px';

  return (
    <span className={`badge ${variantClass}`} style={{ fontSize, padding }}>
      {dot && (
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: 'currentColor', opacity: 0.7, flexShrink: 0
        }} />
      )}
      {children}
    </span>
  );
}

// Divider
export function Divider({ label, style = {} }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, ...style }}>
      <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
      {label && <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{label}</span>}
      {label && <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />}
    </div>
  );
}
