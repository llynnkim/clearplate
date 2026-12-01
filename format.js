// Small display helpers.
export function parseDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d); // local time, avoids off-by-one-day bugs
}

export function formatDate(iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  const d = parseDate(iso);
  return d ? d.toLocaleDateString('en-US', opts) : '';
}

export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d}d ago`;
}

export function isPast(iso) {
  const d = parseDate(iso);
  if (!d) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export const firstName = (name) => (name || '').trim().split(/\s+/)[0] || '';

export const CATEGORIES = [
  { key: 'main', label: 'Main', plural: 'Mains' },
  { key: 'side', label: 'Side', plural: 'Sides' },
  { key: 'dessert', label: 'Dessert', plural: 'Desserts' },
  { key: 'drink', label: 'Drink', plural: 'Drinks' },
];

/** Whole days from today until a yyyy-mm-dd date (0 = today). */
export function daysUntil(iso) {
  const d = parseDate(iso);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

/** "today", "tomorrow", "in 4 days" */
export function relativeDay(iso) {
  const n = daysUntil(iso);
  if (n === null) return '';
  if (n <= 0) return 'today';
  if (n === 1) return 'tomorrow';
  return `in ${n} days`;
}
