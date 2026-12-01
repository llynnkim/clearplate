// Friends — v2 (Figma "App · Friends").
// "Friends" are the people you've been in a gathering with. For each one we
// only show needs they chose to share in a gathering you're BOTH in — the
// database doesn't let you read anything else. If they stop sharing, it
// disappears here too.
import { useState } from 'react';
import { Avatar, Icon, NeedTag, Panel } from '../components/ui.jsx';
import { kindWord } from '../components/DishStatus.jsx';
import { inviteFriends, inviteLink } from '../lib/store.js';
import { formatDate, isPast } from '../lib/format.js';

const TONES = ['yellow', 'sage', 'ink', 'mint', 'blush', 'coral'];
const ORDER = ['allergy', 'intolerance', 'preference', 'dislike', 'crosscontact', 'other'];

/** Everyone you've been in a gathering with, built from your gatherings. */
export function buildFriends(gatherings) {
  const map = new Map();
  for (const g of gatherings) {
    for (const p of g.people) {
      if (p.isMe) continue;
      const f = map.get(p.id) || { id: p.id, name: p.name, gatherings: [], needs: new Map() };
      f.gatherings.push(g);
      for (const n of g.needs.filter((x) => x.personId === p.id)) f.needs.set(`${n.kind}:${n.label.toLowerCase()}`, n);
      map.set(p.id, f);
    }
  }
  return [...map.values()]
    .map((f) => ({
      ...f,
      needs: [...f.needs.values()].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)),
      // Only one gathering together, and it's yours → they came from your invite.
      fromMyInvite: f.gatherings.length === 1 && f.gatherings[0].isHost,
    }))
    .sort((a, b) => b.gatherings.length - a.gatherings.length || a.name.localeCompare(b.name));
}

export default function Friends({ state, onToast }) {
  const friends = buildFriends(state.gatherings);
  const [inviting, setInviting] = useState(null); // friend | 'link'

  return (
    <div className="page fr">
      <header className="fr-head">
        <span>
          <h1>Friends</h1>
          <p>What each friend shares with you.</p>
        </span>
        <button type="button" className="btn btn-coral" onClick={() => setInviting('link')}><Icon name="link" /> Invite a friend</button>
      </header>

      {friends.length === 0 ? (
        <div className="card fr-empty">
          <h2>No one here yet</h2>
          <p className="muted">People show up here once you’re in a gathering together. Create one and send the invite link.</p>
          <a href="#/new" className="btn btn-coral"><Icon name="plus" /> New gathering</a>
        </div>
      ) : (
        <div className="fr-grid">
          {friends.map((f, i) => (
            <article key={f.id} className="card fr-card">
              <div className="fr-card-head">
                <Avatar name={f.name} tone={TONES[i % TONES.length]} size={48} />
                <span className="fr-card-name">
                  <strong>{f.name}</strong>
                  <small>{f.fromMyInvite ? 'Joined from your invite' : `${f.gatherings.length} ${f.gatherings.length === 1 ? 'gathering' : 'gatherings'} together`}</small>
                </span>
                <button type="button" className="icon-btn sm fr-invite" onClick={() => setInviting(f)} aria-label={`Invite ${f.name} to a gathering`} title="Invite to a gathering">
                  <Icon name="calendarPlus" size={16} />
                </button>
              </div>
              <div className="fr-card-needs">
                {f.needs.length ? (
                  f.needs.map((n) => <NeedTag key={n.id} v2 kind={n.kind} label={<>{n.label} <span className="kind-word">{kindWord(n.kind)}</span></>} />)
                ) : (
                  <span className="muted">Hasn’t shared anything yet</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="fr-foot muted small">
        <Icon name="lock" size={14} /> You only see what each person shared in gatherings you’re both in. That doesn’t mean they have no other needs, so always ask.
      </p>

      {inviting && <InvitePanel friend={inviting === 'link' ? null : inviting} state={state} onClose={() => setInviting(null)} onToast={onToast} />}
    </div>
  );
}

function InvitePanel({ friend, state, onClose, onToast }) {
  const first = friend?.name.split(' ')[0];
  const [busy, setBusy] = useState('');
  const upcoming = state.gatherings.filter((g) => !isPast(g.date) && (!friend || !g.people.some((p) => p.id === friend.id)));
  const copy = async (g) => {
    const text = `${first ? `Hi ${first}! ` : ''}Join “${g.name}” on ClearPlate: ${inviteLink(g)}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast(`Invite link for ${g.name} copied${first ? `. Send it to ${first}.` : '.'}`);
    } catch {
      onToast(inviteLink(g));
    }
  };
  const add = async (g) => {
    setBusy(g.id);
    try {
      const n = await inviteFriends(g.id, [friend.id]);
      onToast(n ? `${first} added to ${g.name}. They’ll see “Reply needed”.` : `${first} is already in ${g.name}.`);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };
  return (
    <Panel title={friend ? `Invite ${first}` : 'Invite a friend'} onClose={onClose} footer={<button type="button" className="btn btn-ink" onClick={onClose}>Done</button>}>
      <p className="muted">
        {friend
          ? `Add ${first} to a gathering you host, or copy an invite link for any gathering. ClearPlate doesn’t text or email anyone.`
          : 'Pick a gathering and copy its invite link, then send it however you usually chat. New friends choose what to share when they join.'}
      </p>
      {upcoming.length ? (
        <ul className="fr-options">
          {upcoming.map((g) => (
            <li key={g.id}>
              <span>
                <strong>{g.name}</strong>
                <small className="muted">{g.kind === 'eatout' ? 'Eat out' : 'Potluck'} · {formatDate(g.date)}{g.isHost ? ' · you’re hosting' : ''}</small>
              </span>
              <span className="fr-option-actions">
                {friend && g.isHost && state.features.wall && (
                  <button type="button" className="btn btn-coral btn-sm" disabled={busy === g.id} onClick={() => add(g)}>Add {first}</button>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(g)}>Copy link</button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted fr-none">{friend ? `${first} is already in all your upcoming gatherings.` : 'You don’t have any upcoming gatherings.'} <a href="#/new" className="link-coral">Create one</a>.</p>
      )}
    </Panel>
  );
}
