import { Photo } from '../components/ui.jsx';
import { coverFor } from '../lib/photos.js';
// Home — v2 design (Figma "App · Home").
// Uses only data the app really has. Parts of the design that aren't built yet
// (RSVPs, voting, recipes, notifications) are left out on purpose.
import { NoListedConflicts } from '../components/DishStatus.jsx';
import { Avatar, AvatarStack, avatarTone, Icon } from '../components/ui.jsx';
import { checkAll, planning, statusCounts } from '../lib/summary.js';
import { firstName, formatDate, formatTime, greeting, isPast, relativeDay, timeAgo } from '../lib/format.js';
import { downloadCalendarEvent } from '../lib/calendar.js';

export default function Home({ state }) {
  const name = firstName(state.me.name);
  const upcoming = state.gatherings
    .filter((g) => !isPast(g.date))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const [next, ...later] = upcoming;

  return (
    <div className="page home2">
      <header className="h2-head">
        <h1>
          {greeting()}
          {name ? `, ${name}` : ''}
        </h1>
        <p>What’s cooking with your friends?</p>
      </header>

      {state.loading && !state.gatherings.length ? (
        <p className="muted">Loading your gatherings…</p>
      ) : next ? (
        <NextUp g={next} rsvpOn={state.features.rsvp} />
      ) : (
        <section className="card h2-card h2-empty">
          <h2>No gatherings coming up</h2>
          <p className="muted">Start a potluck, then share the invite link — or open a link a friend sent you to join theirs.</p>
        </section>
      )}

      <section className="h2-actions one">
        <div className="h2-action yellow">
          <span className="h2-action-icon"><Icon name="basket" size={22} /></span>
          <span className="h2-action-text">
            <strong>Host a potluck</strong>
            <span>Friends bring dishes. You see what fits.</span>
          </span>
          <a href="#/new" className="btn btn-ink btn-sm">Start a potluck</a>
        </div>
      </section>

      <div className="h2-cols">
        <ComingUp list={later} hasAny={state.gatherings.length > 0} />
        <div className="h2-side">
          <FromFriends state={state} />
          <aside className="h2-privacy">
            <Icon name="lock" size={16} />
            <span>Your dietary needs are shared per gathering. Only people in that gathering see them, and you can change or remove them anytime.</span>
          </aside>
        </div>
      </div>

    </div>
  );
}

// ── Status pill for a gathering (same rules as the potluck board) ──
function GatheringStatus({ g }) {
  if (g.kind === 'eatout') {
    const n = g.restaurantIds.length;
    return <span className="status status-none"><span className="status-dot" aria-hidden="true">–</span>{n ? `${n} ${n === 1 ? 'place' : 'places'} shortlisted` : 'No places yet'}</span>;
  }
  if (!g.dishes.length) return <span className="status status-none"><span className="status-dot" aria-hidden="true">–</span>No dishes yet</span>;
  if (!g.needs.length) return <span className="status status-unchecked"><span className="status-dot" aria-hidden="true">·</span>Not checked — no needs shared</span>;
  const c = statusCounts(checkAll(g));
  if (c.conflict.length) {
    return <span className="status status-conflict"><span className="status-dot" aria-hidden="true">!</span>{c.conflict.length} potential {c.conflict.length === 1 ? 'conflict' : 'conflicts'}</span>;
  }
  if (c.confirm.length) {
    return <span className="status status-confirm"><span className="status-dot" aria-hidden="true">?</span>{c.confirm.length} {c.confirm.length === 1 ? 'dish needs' : 'dishes need'} a check</span>;
  }
  return <NoListedConflicts />;
}

const kindLabel = (g) => (g.kind === 'eatout' ? 'Night out' : 'Potluck');

// ── "Next up" feature card ────────────────────────────────────
function NextUp({ g, rsvpOn }) {
  const others = g.people.filter((p) => !p.isMe);
  const plan = planning(g);
  return (
    <section className="card h2-card h2-next">
      <Photo photo={coverFor(g.name)} className="h2-next-photo" />
      <div className="h2-next-body">
        <p className="h2-kicker">
          <span className={`h2-pill ${g.kind === 'eatout' ? 'ink' : ''}`}>{kindLabel(g)}</span>
          Next up · {relativeDay(g.date)}
        </p>
        <h2 className="h2-next-title">{g.name}</h2>
        <p className="h2-meta">
          <span><Icon name="calendar" size={18} /> {formatDate(g.date)} · {formatTime(g.time)}</span>
          <span><Icon name="pin" size={18} /> {g.location}</span>
        </p>
        <p className="h2-people">
          {others.length > 0 && (
            <span className="avatar-stack">
              {others.slice(0, 4).map((p) => <Avatar key={p.id} name={p.name} tone={avatarTone(g, p.id)} size={32} />)}
            </span>
          )}
          {rsvpOn
            ? (() => {
                const going = g.people.filter((p) => p.rsvp === 'going').length;
                const waiting = g.people.filter((p) => !p.rsvp).length;
                return `${going} going${waiting ? ` · ${waiting} hasn’t replied` : ''}`.replace('hasn’t', waiting === 1 ? 'hasn’t' : 'haven’t');
              })()
            : `${g.people.length} ${g.people.length === 1 ? 'person' : 'people'} in this gathering`}
        </p>
        <p className="h2-status-row">
          <GatheringStatus g={g} />
          {g.kind !== 'eatout' && plan.totalWant > 0 && (
            <span className="muted">{plan.claimed} of {plan.totalWant} dishes claimed</span>
          )}
        </p>
        <div className="h2-buttons">
          <a href={`#/g/${g.id}`} className="btn btn-coral"><Icon name="arrowRight" /> Open gathering</a>
          <button type="button" className="btn btn-outline" onClick={() => downloadCalendarEvent(g)}>
            <Icon name="calendarPlus" /> Add to calendar
          </button>
        </div>
      </div>
    </section>
  );
}

// ── "Coming up" list ──────────────────────────────────────────
function ComingUp({ list, hasAny }) {
  return (
    <section className="card h2-card h2-list">
      <div className="h2-list-head">
        <h2>Coming up</h2>
        {hasAny && <a href="#/gatherings" className="link-coral">See all gatherings</a>}
      </div>
      {list.length ? (
        list.slice(0, 4).map((g) => (
          <a key={g.id} href={`#/g/${g.id}`} className="h2-row">
            <span className={`h2-row-icon ${g.kind === 'eatout' ? '' : 'yellow'}`}>
              <Icon name={g.kind === 'eatout' ? 'store' : 'basket'} size={20} />
            </span>
            <span className="h2-row-text">
              <strong>{g.name}</strong>
              <small>{formatDate(g.date)} · {g.location}</small>
            </span>
            <span className="h2-row-side">
              <AvatarStack g={g} max={3} size={28} />
              <GatheringStatus g={g} />
            </span>
          </a>
        ))
      ) : (
        <p className="muted h2-list-empty">
          {hasAny ? 'Nothing else planned yet.' : 'Your upcoming gatherings show up here.'}
        </p>
      )}
    </section>
  );
}

// ── "From your friends": recent activity by other people ──────
function FromFriends({ state }) {
  const items = state.gatherings
    .flatMap((g) =>
      (g.activity || [])
        .filter((a) => a.actorId && a.actorId !== state.me.id)
        .map((a) => ({ ...a, g, person: g.people.find((p) => p.id === a.actorId) }))
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 4);

  return (
    <section className="card h2-card h2-friends">
      <h2>From your friends</h2>
      {items.length ? (
        items.map((a) => (
          <a key={a.id} href={`#/g/${a.g.id}/activity`} className="h2-feed">
            <Avatar name={a.person?.name || a.text} tone={a.person ? avatarTone(a.g, a.actorId) : 'mint'} size={34} />
            <span>
              <strong>{a.text}</strong>
              <small>{a.g.name} · {timeAgo(a.at)}</small>
            </span>
          </a>
        ))
      ) : (
        <p className="muted h2-list-empty">When friends join your gatherings, add dishes or share needs, it shows up here.</p>
      )}
    </section>
  );
}
