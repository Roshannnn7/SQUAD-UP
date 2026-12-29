// Avatar component — shows user initials or photo with optional online indicator
export default function Avatar({ 
  user, 
  size = 40, 
  showOnline = false, 
  isOnline = false,
  className = ''
}) {
  const colors = [
    '#6C63FF', '#00D9A6', '#FF6B6B', '#FFD93D', '#A78BFA',
    '#34D399', '#F87171', '#60A5FA', '#FB923C', '#E879F9'
  ];

  const getColor = (name = '') => {
    const code = name.charCodeAt(0) + (name.charCodeAt(1) || 0);
    return colors[code % colors.length];
  };

  const getInitials = (name = '') => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return parts[0][0] + parts[1][0];
    return name.slice(0, 2).toUpperCase();
  };

  const name = user?.name || '?';
  const bgColor = getColor(name);

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }} className={className}>
      {user?.photoURL ? (
        <img
          src={user.photoURL}
          alt={name}
          style={{
            width: size, height: size,
            borderRadius: '50%',
            objectFit: 'cover',
            border: '2px solid var(--bg-secondary)',
          }}
        />
      ) : (
        <div
          style={{
            width: size, height: size,
            borderRadius: '50%',
            background: `linear-gradient(135deg, ${bgColor}CC, ${bgColor})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.36,
            fontWeight: 700,
            color: '#fff',
            fontFamily: 'var(--font-heading)',
            border: '2px solid var(--bg-secondary)',
            flexShrink: 0,
          }}
        >
          {getInitials(name)}
        </div>
      )}
      {showOnline && (
        <span
          style={{
            position: 'absolute',
            bottom: 1,
            right: 1,
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: '50%',
            background: isOnline ? 'var(--secondary)' : 'var(--text-muted)',
            border: '2px solid var(--bg-secondary)',
            boxShadow: isOnline ? '0 0 6px rgba(0,217,166,0.6)' : 'none',
          }}
        />
      )}
    </div>
  );
}

// Avatar stack — shows multiple avatars overlapping
export function AvatarStack({ users = [], max = 4, size = 32 }) {
  const shown = users.slice(0, max);
  const extra = users.length - max;

  return (
    <div className="avatar-stack" style={{ display: 'flex' }}>
      {shown.map((user, i) => (
        <Avatar key={user.id || i} user={user} size={size} />
      ))}
      {extra > 0 && (
        <div
          style={{
            width: size, height: size,
            borderRadius: '50%',
            background: 'var(--bg-tertiary)',
            border: '2px solid var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.32,
            fontWeight: 700,
            color: 'var(--text-secondary)',
            marginLeft: -8,
          }}
        >
          +{extra}
        </div>
      )}
    </div>
  );
}
