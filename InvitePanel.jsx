import { useState } from 'react';
import { Avatar, avatarTone, Icon, Panel } from './ui.jsx';
import { displayName, inviteLink, resetInviteLink } from '../lib/store.js';

export default function InvitePanel({ g, onClose, onToast }) {
  const link = inviteLink(g);
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);
  // P3.4 ethics fix: a forwarded link let anyone join and see guests' shared needs,
  // and there was no way to stop it. The host can now replace the link; the old
  // one stops working right away. People already in the gathering stay in.
  const reset = async () => {
    if (!window.confirm('Make a new invite link? The current link stops working right away. People already in this gathering stay in.')) return;
    setResetting(true);
    try {
      await resetInviteLink(g);
      onToast('New invite link made. The old one no longer works.');
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setResetting(false);
    }
  };
  const message = `Join my potluck “${g.name}” on ClearPlate — add your dish and any dietary needs: ${link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onToast('Invite link copied');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      document.getElementById('invite-link')?.select();
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: g.name, text: message, url: link });
    } catch {
      /* closed the share sheet */
    }
  };

  return (
    <Panel title="Invite friends" onClose={onClose} footer={<button type="button" className="btn btn-ink" onClick={onClose}>Done</button>}>
      <p className="muted">Send this link to friends. They’ll create an account (or sign in), join, then add their dish and the dietary needs they want to share.</p>

      <div className="field">
        <label htmlFor="invite-link">Invite link</label>
        <div className="inline-add">
          <input id="invite-link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button type="button" className="btn btn-coral" onClick={copy}>
            <Icon name={copied ? 'check' : 'plus'} size={16} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      {typeof navigator !== 'undefined' && navigator.share && (
        <button type="button" className="btn btn-outline btn-block" onClick={share}>
          <Icon name="arrowRight" /> Share via messages…
        </button>
      )}

      <div className="notice" style={{ marginTop: 18 }}>
        <Icon name="lock" size={16} />
        <span>Anyone with this link can join, so share it only with people you’re inviting. Guests see the address, dishes and shared needs.</span>
      </div>
      {g.isHost && (
        <div className="invite-reset">
          <span>
            <strong>Link sent to the wrong person, or forwarded?</strong>
            <small>Make a new link. The old one stops working; people already here stay in. You can remove anyone from the guest list.</small>
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={reset} disabled={resetting}>{resetting ? 'Resetting…' : 'Reset link'}</button>
        </div>
      )}

      <h3 className="h3" style={{ margin: '18px 0 8px' }}>In this gathering ({g.people.length})</h3>
      <ul className="member-list">
        {g.people.map((p) => (
          <li key={p.id}>
            <Avatar name={p.name} tone={avatarTone(g, p.id)} size={30} />
            {displayName(p)}
            {p.isHost && <span className="type-tag">Host</span>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
