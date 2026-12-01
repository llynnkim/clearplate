// Shared top navigation (Figma v2). Desktop: logo, centered pill tabs, New gathering, account menu.
// Phones: logo, New, account menu at the top; tabs move to the bottom bar (see App.jsx).
// Notifications from the design aren't built yet, so the bell isn't shown.
// Explore (sample restaurants) is only reachable from existing eat-out gatherings.
import { useEffect, useRef, useState } from 'react';
import { Avatar, Icon, Logo } from './ui.jsx';
import { signOut } from '../lib/store.js';
import { go } from '../lib/router.js';

const TABS = [
  { key: 'home', label: 'Home', href: '#/' },
  { key: 'gatherings', label: 'Gatherings', href: '#/gatherings' },
  // Recipes and Eat out were removed from the design (Nov 30 Figma).
  { key: 'friends', label: 'Friends', href: '#/friends' },
];

export default function TopNav({ state, active }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const name = state.me.name || 'You';
  const shared = state.gatherings.reduce(
    (n, g) => n + g.needs.filter((x) => g.people.find((p) => p.id === x.personId)?.isMe).length,
    0
  );

  // Close the menu on outside click, Escape, or navigation.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => menuRef.current && !menuRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onNav = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onNav);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onNav);
    };
  }, [open]);

  return (
    <header className="topnav">
      <a href="#/" className="topnav-logo" aria-label="ClearPlate home"><Logo /></a>

      <nav className="topnav-tabs" aria-label="Main">
        {TABS.map((t) => (
          <a key={t.key} href={t.href} className={active === t.key ? 'active' : ''} aria-current={active === t.key ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>

      <div className="topnav-right">
        <a href="#/new" className="btn btn-coral btn-sm topnav-new">
          <Icon name="plus" size={16} /> <span className="topnav-new-long">New gathering</span><span className="topnav-new-short">New</span>
        </a>
        <div className="topnav-menu" ref={menuRef}>
          <button
            type="button"
            className={`topnav-avatar ${active === 'profile' ? 'active' : ''}`}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Account menu"
            onClick={() => setOpen((x) => !x)}
          >
            <Avatar name={name} tone="coral" size={40} />
          </button>
          {open && (
            <div className="topnav-dropdown" role="menu">
              <div className="td-me">
                <strong>{name}</strong>
                <small>{shared} {shared === 1 ? 'need' : 'needs'} shared</small>
              </div>
              <a href="#/profile" role="menuitem"><Icon name="user" size={18} /> My profile</a>
              <a href="#/friends" role="menuitem"><Icon name="users" size={18} /> Friends</a>
              <p className="td-note">
                <Icon name="lock" size={14} /> Early prototype. Shared only with people in each gathering. Only checks what people type in — never a safety check.
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setOpen(false);
                  await signOut();
                  go('/');
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
