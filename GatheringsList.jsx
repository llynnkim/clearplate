import { Photo } from '../components/ui.jsx';
import { coverFor } from '../lib/photos.js';
// My Gatherings — v2 (Figma "App · My Gatherings").
import { useState } from 'react';
import { AvatarStack, Icon } from '../components/ui.jsx';
import { formatDate, formatTime, isPast } from '../lib/format.js';
import { setRsvp } from '../lib/store.js';
import { go } from '../lib/router.js';

const FILTERS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'hosting', label: 'Hosting' },
  { key: 'invited', label: 'Invited' },
  { key: 'past', label: 'Past' },
];

const kindLabel = (g) => (g.kind === 'eatout' ? 'Eat out' : 'Potluck');
const myRsvp = (g) => g.people.find((p) => p.isMe)?.rsvp ?? null;
const goingCount = (g) => g.people.filter((p) => p.rsvp === 'going').length;

export default function GatheringsList({ state, onToast, filter: routeFilter }) {
  const rsvpOn = state.features.rsvp;
  const byDate = (a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
  const upcoming = state.gatherings.filter((g) => !isPast(g.date)).sort(byDate);
  const past = state.gatherings.filter((g) => isPast(g.date)).sort((a, b) => byDate(b, a));
  const lists = {
    upcoming,
    hosting: upcoming.filter((g) => g.isHost),
    invited: upcoming.filter((g) => !g.isHost),
    past,
  };
  const filter = FILTERS.some((f) => f.key === routeFilter) ? routeFilter : 'upcoming';
  const shown = lists[filter];

  return (
    <div className="page gl2">
      <header className="gl2-head">
        <h1>Gatherings</h1>
        <p>Everything you’re hosting or invited to. Saved to your account, and shared only with the people in each gathering.</p>
      </header>

      <div className="filter-chips gl2-filters" role="tablist" aria-label="Show">
        {FILTERS.map((f) => (
          <a
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            href={f.key === 'upcoming' ? '#/gatherings' : `#/gatherings/${f.key}`}
            className={`chip ${filter === f.key ? 'on' : ''}`}
          >
            {f.label} · {lists[f.key].length}
          </a>
        ))}
      </div>

      {state.loading && !state.gatherings.length ? (
        <p className="muted">Loading your gatherings…</p>
      ) : filter === 'past' ? (
        <PastList list={past} />
      ) : shown.length ? (
        <div className="gl2-grid">
          {shown.map((g) => <GatheringTile key={g.id} g={g} rsvpOn={rsvpOn} onToast={onToast} />)}
        </div>
      ) : (
        <EmptyState filter={filter} />
      )}

      {filter !== 'past' && past.length > 0 && <PastList list={past.slice(0, 3)} more={past.length > 3} />}
    </div>
  );
}

function EmptyState({ filter }) {
  const text = {
    upcoming: 'Nothing coming up. Start a potluck, or open an invite link a friend sent you.',
    hosting: 'You’re not hosting anything coming up.',
    invited: 'No invitations right now. When a friend sends you a link and you join, it shows up here.',
  }[filter];
  return (
    <div className="card gl2-empty">
      <p className="muted">{text}</p>
      <a href="#/new" className="btn btn-coral btn-sm"><Icon name="plus" size={16} /> New gathering</a>
    </div>
  );
}

function Badge({ g, rsvpOn }) {
  if (g.isHost) return <span className="gl2-badge host">Hosting</span>;
  if (!rsvpOn) return <span className="gl2-badge going">Invited</span>;
  const r = myRsvp(g);
  if (r === 'going') return <span className="gl2-badge going">Going</span>;
  if (r === 'not_going') return <span className="gl2-badge out">Can’t go</span>;
  if (r === 'maybe') return <span className="gl2-badge reply">Not sure yet</span>;
  return <span className="gl2-badge reply">Reply needed</span>;
}

function GatheringTile({ g, rsvpOn, onToast }) {
  const [busy, setBusy] = useState(false);
  const r = myRsvp(g);
  const needsReply = rsvpOn && !g.isHost && !r;

  const reply = async (e, status) => {
    setBusy(true);
    try {
      await setRsvp(g.id, status);
      onToast(status === 'going' ? `You’re going to ${g.name}` : `Got it — you can’t make ${g.name}`);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const line =
    g.kind === 'eatout'
      ? `${g.restaurantIds.length} ${g.restaurantIds.length === 1 ? 'place' : 'places'} shortlisted`
      : rsvpOn
        ? `${goingCount(g)} going`
        : `${g.people.length} ${g.people.length === 1 ? 'person' : 'people'}`;

  return (
    // The whole card is clickable through the title link (stretched with CSS); RSVP buttons sit above it.
    <article className="card gl2-tile">
      <Photo photo={coverFor(g.name)} width={600} className="gl2-photo" />
      <span className="gl2-badge-slot"><Badge g={g} rsvpOn={rsvpOn} /></span>
      <div className="gl2-body">
        <p className="gl2-kind">{kindLabel(g)}</p>
        <h2><a href={`#/g/${g.id}`} className="gl2-link">{g.name}</a></h2>
        <p className="gl2-when"><Icon name="calendar" size={18} /> {formatDate(g.date)} · {formatTime(g.time)}</p>
        <p className="gl2-people">
          <AvatarStack g={g} max={4} size={28} />
          <span>{line}</span>
        </p>
        {needsReply && (
          <div className="gl2-rsvp">
            <button type="button" className="btn btn-coral btn-sm" disabled={busy} onClick={(e) => reply(e, 'going')}>I’m going</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={(e) => reply(e, 'not_going')}>Can’t go</button>
          </div>
        )}
      </div>
    </article>
  );
}

function PastList({ list, more }) {
  if (!list.length) {
    return (
      <div className="card gl2-empty">
        <p className="muted">Past gatherings show up here after their date.</p>
      </div>
    );
  }
  return (
    <section className="card gl2-past">
      <div className="gl2-past-head">
        <h2>Past gatherings</h2>
        {more && <a href="#/gatherings/past" className="link-coral">See all</a>}
      </div>
      {list.map((g) => {
        const summary =
          g.kind === 'eatout'
            ? `${g.restaurantIds.length} ${g.restaurantIds.length === 1 ? 'place' : 'places'} shortlisted`
            : `${g.dishes.length} ${g.dishes.length === 1 ? 'dish' : 'dishes'} shared`;
        return (
          <div key={g.id} className="gl2-past-row">
            <a href={`#/g/${g.id}`} className="gl2-past-name">
              <strong>{g.name}</strong>
              <small>{kindLabel(g)} · {formatDate(g.date, { month: 'short', day: 'numeric' })}{g.kind === 'eatout' && g.location ? ` · ${g.location}` : ''}</small>
            </a>
            <span className="gl2-past-side">
              <span className="muted">{summary}</span>
              <AvatarStack g={g} max={3} size={28} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(`/new/again/${g.id}`)}>Plan again</button>
            </span>
          </div>
        );
      })}
    </section>
  );
}
