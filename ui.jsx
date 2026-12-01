import { photoSrc } from '../lib/photos.js';
// Small reusable pieces from the ClearPlate component sheet.
import { useEffect } from 'react';
import { NEED_KINDS, STATUS_LABELS } from '../lib/matching.js';

// ── Icons (simple 24px line icons) ────────────────────────────
const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  waves: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  leaf: 'M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7',
  minusCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12h8',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  send: 'M21 3 3 10.5l7 2.5 2.5 7zM21 3 10 13',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  calendarPlus: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  pin: 'M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  check: 'M5 12.5 10 17 19 7',
  alert: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  chevronRight: 'M9 5l7 7-7 7',
  chevronLeft: 'M15 5l-7 7 7 7',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  x: 'M6 6l12 12M18 6 6 18',
  camera: 'M4 8h3l2-3h6l2 3h3v12H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  basket: 'M3 10h18l-2 10H5zM8 10l4-6 4 6',
  store: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  menu: 'M4 7h16M4 12h16M4 17h16',
  heart: 'M12 20s-7-4.4-9.2-8.7A5 5 0 0 1 12 6.3a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20z',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z',
  message: 'M4 5h16v11H8l-4 4z',
  utensils: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8',
  thumbUp: 'M7 11v9H4v-9zM7 11l4-8a2.5 2.5 0 0 1 2.5 2.5V9h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7',
  thumbDown: 'M7 13V4H4v9zM7 13l4 8a2.5 2.5 0 0 0 2.5-2.5V15h5.5a2 2 0 0 0 2-2.3l-1.2-7A2 2 0 0 0 17.8 4H7',
  book: 'M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 2h14v-4',
};

export function Icon({ name, size = 18, stroke = 1.8, className = '', style }) {
  return (
    <svg
      className={`icon ${className}`}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Logo({ size = 'md' }) {
  return (
    <span className={`logo logo-${size}`} aria-label="ClearPlate">
      clearplate
      <svg className="logo-swoosh" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 6 C 30 2, 70 2, 98 6" />
        <path d="M10 8 C 40 6, 60 6, 90 8" />
      </svg>
    </span>
  );
}

// ── Avatars ───────────────────────────────────────────────────
const AVATAR_TONES = ['coral', 'yellow', 'sage', 'ink', 'mint', 'blush'];

export function avatarTone(g, personId) {
  const idx = g.people.findIndex((p) => p.id === personId);
  return AVATAR_TONES[Math.max(0, idx) % AVATAR_TONES.length];
}

export function Avatar({ name, tone = 'coral', size = 40 }) {
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={`avatar tone-${tone}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {letter}
    </span>
  );
}

export function AvatarStack({ g, max = 5, size = 32 }) {
  const shown = g.people.slice(0, max);
  return (
    <span className="avatar-stack">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} tone={avatarTone(g, p.id)} size={size} />
      ))}
      {g.people.length > max && <span className="avatar avatar-more" style={{ width: size, height: size }}>+{g.people.length - max}</span>}
    </span>
  );
}

// ── Tags & pills ──────────────────────────────────────────────
// v2 need tags (Components iteration 2): the type is shown by an icon, fill and outline — never color alone.
const KIND_ICON = { allergy: 'alert', intolerance: 'waves', preference: 'leaf', crosscontact: 'utensils', dislike: 'minusCircle', other: 'message' };

export function NeedTag({ label, kind, showKind = true, onClick, size, v2, hostOnly }) {
  const Tag = onClick ? 'button' : 'span';
  if (v2) {
    return (
      <Tag type={onClick ? 'button' : undefined} className={`need-v2 nv2-${kind}`} onClick={onClick} title={NEED_KINDS[kind]?.label}>
        <Icon name={KIND_ICON[kind] || 'minusCircle'} size={14} stroke={2} />
        {label}
        <span className="sr-only">({NEED_KINDS[kind]?.label}{hostOnly ? ', only the host sees this' : ''})</span>
        {hostOnly && <Icon name="lock" size={12} stroke={2} className="nv2-lock" />}
      </Tag>
    );
  }
  return (
    <Tag type={onClick ? 'button' : undefined} className={`need-tag need-${kind} ${size === 'sm' ? 'need-sm' : ''}`} onClick={onClick}>
      {label}
      {showKind && <span className="need-kind">{NEED_KINDS[kind]?.label}</span>}
    </Tag>
  );
}

export function KindBadge({ kind }) {
  return <span className={`need-tag need-${kind} kind-badge`}>{NEED_KINDS[kind]?.label}</span>;
}

const STATUS_ICON = { unchecked: '·', none: '–', confirm: '?', conflict: '!' };

export function StatusPill({ status }) {
  return (
    <span className={`status status-${status}`}>
      <span className="status-dot" aria-hidden="true">{STATUS_ICON[status]}</span>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function SampleBadge() {
  return <span className="sample-badge">Sample data</span>;
}

// ── Toast ─────────────────────────────────────────────────────
export function Toast({ message, tone = 'ok', onDone }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className={`toast toast-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="toast-check"><Icon name={tone === 'error' ? 'alert' : 'check'} size={14} stroke={2.6} /></span>
      {message}
    </div>
  );
}

// ── Side panel (desktop) / bottom sheet (mobile) ──────────────
export function Panel({ title, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('panel-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('panel-open');
    };
  }, [onClose]);
  return (
    <>
      <div className="panel-backdrop" onClick={onClose} />
      <aside className="panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="panel-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="panel-body">{children}</div>
        {footer && <div className="panel-foot">{footer}</div>}
      </aside>
    </>
  );
}

// ── Chip input (ingredients, extra words) ─────────────────────
export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

export function SafetyNote({ compact }) {
  return (
    <p className={`safety-note ${compact ? 'compact' : ''}`}>
      <Icon name="info" size={16} />
      <span>
        ClearPlate only compares the ingredients people type in with the needs shared here. It can’t read labels or see
        hidden ingredients, how food was made, or cross-contact, and it never labels a dish as safe. “No listed conflicts”
        just means nothing typed in matched. Ask the person bringing a dish, and check with the person who has the need.
      </span>
    </p>
  );
}

// ── Switch (on/off toggle) ────────────────────────────────────
export function Switch({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={`switch ${on ? 'on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span />
    </button>
  );
}

/** A real cover photo inside a .photo-ph box (decorative, so empty alt by default). */
export function Photo({ photo, width = 800, className = '', alt = '' }) {
  return (
    <div className={`photo-ph has-photo ${className}`}>
      <img src={photoSrc(photo, width)} alt={alt} loading="lazy" decoding="async" />
    </div>
  );
}
