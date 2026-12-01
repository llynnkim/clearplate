// Eat-out gathering, v2 (Figma "App · Eat out vote").
// Places come from two sources: sample restaurants on the shortlist
// (g.restaurantIds) and places people suggested by name or link
// (g.customPlaces). Votes, "When works?" and the lock-in are saved in
// Supabase (migration-7) and update live for everyone in the gathering.
import { useMemo, useState } from 'react';
import { Avatar, avatarTone, Icon } from './ui.jsx';
import { checkRestaurant, RESTAURANTS, restaurantById } from '../lib/restaurants.js';
import { castVote, getState, lockIn, personName, removeCustomPlace, reopenVoting, suggestPlace, toggleShortlist, toggleTime } from '../lib/store.js';
import { formatDate, formatTime, parseDate } from '../lib/format.js';
import { downloadCalendarEvent } from '../lib/calendar.js';

// ── helpers ───────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, n) => {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const addHours = (hhmm, n) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${pad(Math.min(23, Math.max(0, h + n)))}:${pad(m)}`;
};
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export function votingState(g) {
  if (g.chosenPlace) return 'locked';
  if (g.voteClosesAt && Date.now() >= g.voteClosesAt) return 'closed';
  return 'open';
}

export function deadlineText(g) {
  if (!g.voteClosesAt) return '';
  const d = new Date(g.voteClosesAt);
  return `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '')}`;
}

/** Every place in this gathering, in the order they were added. */
export function placesOf(g) {
  const samples = g.restaurantIds
    .map((rid) => restaurantById(rid))
    .filter(Boolean)
    .map((r) => ({ id: r.id, name: r.name, sample: r, url: '', addedBy: g.shortlistBy?.[r.id] || null, meta: `${r.cuisine} · ${r.price} · ${r.area}` }));
  const custom = (g.customPlaces || []).map((c) => ({
    id: c.id,
    name: c.name,
    custom: c,
    url: c.url,
    addedBy: c.addedBy,
    meta: c.url ? `Website · ${hostOf(c.url)}` : 'Added by name',
  }));
  return [...samples, ...custom].map((p) => {
    const votes = (g.placeVotes || []).filter((v) => v.placeId === p.id);
    const yes = votes.filter((v) => v.vote === 'yes').map((v) => v.userId);
    const no = votes.filter((v) => v.vote === 'no').map((v) => v.userId);
    return { ...p, yes, no, mine: votes.find((v) => v.userId === getState().me.id)?.vote || null };
  });
}

function leadingId(places) {
  const scored = places.map((p) => ({ id: p.id, score: p.yes.length - p.no.length, yes: p.yes.length })).filter((p) => p.yes > 0);
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score || b.yes - a.yes);
  if (scored[1] && scored[1].score === scored[0].score && scored[1].yes === scored[0].yes) return null; // tie
  return scored[0].id;
}

/** One short line about what the group shared vs. this place. Never "safe". */
function fitFor(place, g) {
  const needs = g.needs.filter((n) => n.kind !== 'dislike');
  if (!place.sample) {
    if (!needs.length) return { tone: 'neutral', icon: 'help', text: 'Menu not checked' };
    const labels = [...new Set(needs.map((n) => n.label.toLowerCase()))].slice(0, 2).join(' and ');
    return { tone: 'confirm', icon: 'help', text: `Menu not checked. Ask about ${labels}` };
  }
  if (!needs.length) return { tone: 'neutral', icon: 'minus', text: 'Nobody has shared a need yet' };
  const { results, total, conflict, confirm } = checkRestaurant(place.sample, needs);
  // Which need shows up most on this (sample) menu?
  const byNeed = new Map();
  results.forEach(({ check }) => {
    new Set(check.conflicts.map((c) => c.need.label)).forEach((label) => byNeed.set(label, (byNeed.get(label) || 0) + 1));
  });
  const [topLabel, topCount] = [...byNeed.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  if (topLabel && topCount / total >= 0.5) return { tone: 'conflict', icon: 'alert', text: `${topLabel} in most dishes` };
  if (conflict) return { tone: 'conflict', icon: 'alert', text: `${conflict} of ${total} dishes list a conflict` };
  if (confirm) {
    const note = results.find((x) => x.check.status === 'confirm' && x.item.note);
    return { tone: 'confirm', icon: 'help', text: note ? `Ask about ${note.item.name.toLowerCase()}` : `${confirm} dishes need confirmation` };
  }
  return { tone: 'neutral', icon: 'minus', text: 'No listed conflicts so far' };
}

// ── Top of the page ───────────────────────────────────────────
export function EatOutHero({ g, rsvpOn, rsvpBar, actions }) {
  const status = votingState(g);
  const eligible = g.people.filter((p) => p.rsvp !== 'not_going');
  const voted = new Set((g.placeVotes || []).map((v) => v.userId));
  const votedCount = eligible.filter((p) => voted.has(p.id)).length;
  const going = g.people.filter((p) => !rsvpOn || p.rsvp === 'going');
  return (
    <section className="ev-hero">
      <a href="#/gatherings" className="back-link"><Icon name="chevronLeft" size={16} /> Gatherings</a>
      <div className="ev-hero-row">
        <div className="ev-hero-text">
          <p className="gp-pills">
            <span className="gp-pill ink">Eat out</span>
            {/* P3.4: no countdown pill; the deadline (if any) is plain text below */}
            {status === 'open' && <span className="gp-pill yellow">Voting open</span>}
            {status === 'closed' && <span className="gp-pill neutral">Voting closed</span>}
            {status === 'locked' && <span className="gp-pill sage">Locked in</span>}
          </p>
          <h1 className="gp-title">{g.name}</h1>
          <p className="gp-people">
            <span className="avatar-stack">
              {going.slice(0, 6).map((p) => <Avatar key={p.id} name={p.name} tone={avatarTone(g, p.id)} size={34} />)}
            </span>
            {rsvpOn ? `${going.length} going` : `${g.people.length} people`} · {votedCount} of {eligible.length} {eligible.length === 1 ? 'has' : 'have'} voted
          </p>
          <p className="gp-line ev-when">
            <Icon name="calendar" size={18} /> {formatDate(g.date, { weekday: 'long', month: 'short', day: 'numeric' })} · {formatTime(g.time)}
            <span className="muted"> · {status === 'locked' ? g.location : 'Place and time still being decided'}</span>
          </p>
          {g.description && <p className="gp-desc">{g.description}</p>}
          {status === 'open' && g.voteClosesAt && <p className="muted small">The host set voting to close {deadlineText(g)}. No reminders are sent.</p>}
          {rsvpBar}
        </div>
        <div className="ev-hero-actions">{actions}</div>
      </div>
    </section>
  );
}

// ── Places + voting ───────────────────────────────────────────
export function PlaceVoting({ g, onToast }) {
  const places = placesOf(g);
  const leader = leadingId(places);
  const status = votingState(g);
  const open = status === 'open';
  const [busy, setBusy] = useState('');
  const anySample = places.some((p) => p.sample);

  const vote = async (p, v) => {
    setBusy(p.id);
    try {
      await castVote(g.id, p.id, p.mine === v ? null : v);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };
  const remove = async (p) => {
    if (!window.confirm(`Remove ${p.name} and its votes?`)) return;
    try {
      if (p.sample) await toggleShortlist(g.id, p.sample);
      else await removeCustomPlace(g, p.custom);
      onToast(`Removed ${p.name}`);
    } catch (e) {
      onToast(e.message, 'error');
    }
  };

  return (
    <section className="ev-places">
      <div className="ev-places-head">
        <h2>Where should we go?</h2>
        {anySample && <span className="sample-badge">Sample places</span>}
      </div>
      {places.length === 0 && (
        <div className="card ev-empty">
          <p><strong>No places yet.</strong> Suggest one below, or browse the sample restaurants.</p>
          <a href={`#/explore/${g.id}`} className="btn btn-outline btn-sm"><Icon name="compass" size={16} /> Browse sample places</a>
        </div>
      )}
      {places.map((p) => {
        const fit = fitFor(p, g);
        const chosen = g.chosenPlace === p.id;
        const canRemove = open && (p.addedBy === getState().me.id || g.isHost);
        const nameOf = (id) => g.people.find((x) => x.id === id)?.name || 'Former guest';
        return (
          <article key={p.id} className={`card ev-place ${leader === p.id || chosen ? 'lead' : ''}`}>
            <span className="photo-ph ev-photo" aria-hidden="true"><Icon name="camera" /></span>
            <div className="ev-place-body">
              <p className="ev-place-title">
                {p.sample ? (
                  <a href={`#/r/${p.id}/${g.id}`}>{p.name}</a>
                ) : p.url ? (
                  <a href={p.url} target="_blank" rel="noopener noreferrer">{p.name} <Icon name="arrowRight" size={14} /></a>
                ) : (
                  <span>{p.name}</span>
                )}
                {chosen ? <span className="ev-badge locked">Locked in</span> : leader === p.id && <span className="ev-badge">Leading</span>}
              </p>
              <p className="ev-meta">{p.meta}{p.sample ? ' · sample menu' : ''}</p>
              <p className="ev-by">
                {p.addedBy ? <><Avatar name={nameOf(p.addedBy)} tone={avatarTone(g, p.addedBy)} size={20} /> Suggested by {personName(g, p.addedBy)}</> : <span className="muted">On the shortlist</span>}
                {canRemove && <button type="button" className="ev-remove" onClick={() => remove(p)}>Remove</button>}
              </p>
              <span className={`ev-fit ${fit.tone}`}>
                <span className="ev-fit-dot" aria-hidden="true">{fit.icon === 'alert' ? '!' : fit.icon === 'help' ? '?' : '–'}</span>
                {fit.text}
              </span>
            </div>
            <div className="ev-votes">
              <button type="button" className={`ev-vote ${p.mine === 'yes' ? 'on' : ''}`} aria-pressed={p.mine === 'yes'} disabled={!open || busy === p.id} onClick={() => vote(p, 'yes')} aria-label={`Yes to ${p.name}, ${p.yes.length} so far`}>
                <Icon name="thumbUp" size={16} /> Yes · {p.yes.length}
              </button>
              <button type="button" className={`ev-vote ${p.mine === 'no' ? 'on' : ''}`} aria-pressed={p.mine === 'no'} disabled={!open || busy === p.id} onClick={() => vote(p, 'no')} aria-label={`No to ${p.name}, ${p.no.length} so far`}>
                <Icon name="thumbDown" size={16} /> No · {p.no.length}
              </button>
              {p.yes.length > 0 && (
                <span className="avatar-stack ev-voters" title={`Yes: ${p.yes.map(nameOf).join(', ')}${p.no.length ? ` · No: ${p.no.map(nameOf).join(', ')}` : ''}`}>
                  {p.yes.slice(0, 5).map((id) => <Avatar key={id} name={nameOf(id)} tone={avatarTone(g, id)} size={24} />)}
                </span>
              )}
            </div>
          </article>
        );
      })}
      {open ? <SuggestPlace g={g} onToast={onToast} /> : <p className="muted small ev-closed">{status === 'locked' ? 'The host locked in a place, so voting is closed.' : 'Voting is closed.'}</p>}
      <p className="ev-foot">
        Restaurant menus here are sample data. Checks only cover what a menu lists — always ask staff about ingredients and cross-contact.
      </p>
    </section>
  );
}

function SuggestPlace({ g, onToast }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const q = text.trim().toLowerCase();
  const matches = q.length >= 2 && !/^https?:|^www\./.test(q) ? RESTAURANTS.filter((r) => r.name.toLowerCase().includes(q) && !g.restaurantIds.includes(r.id)).slice(0, 3) : [];
  const submit = async (sample) => {
    setBusy(true);
    try {
      const exact = sample || RESTAURANTS.find((r) => r.name.toLowerCase() === q);
      const name = await suggestPlace(g, text, exact && !g.restaurantIds.includes(exact.id) ? exact : null);
      onToast(`Suggested ${name}`);
      setText('');
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ev-suggest-wrap">
      <form
        className="ev-suggest"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Icon name="search" size={18} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Suggest a place by name or link" aria-label="Suggest a place by name or link" maxLength={500} />
        <button type="submit" className="btn btn-ink btn-sm" disabled={busy || !text.trim()}>Suggest</button>
      </form>
      {matches.length > 0 && (
        <div className="ev-matches" role="list">
          {matches.map((r) => (
            <button key={r.id} type="button" role="listitem" className="ev-match" onClick={() => submit(r)} disabled={busy}>
              <strong>{r.name}</strong> <span className="muted">{r.cuisine} · {r.area}</span> <span className="sample-badge">Sample</span>
            </button>
          ))}
        </div>
      )}
      <p className="muted small ev-suggest-hint">
        Type any place, or paste its website. Places you type in aren’t checked against a menu. <a href={`#/explore/${g.id}`} className="link-coral">Browse sample places</a>
      </p>
    </div>
  );
}

// ── When works? ───────────────────────────────────────────────
export function gridOf(g) {
  const baseDate = g.pollDate || g.date;
  const baseTime = g.pollTime || g.time || '19:00';
  return {
    days: [-1, 0, 1].map((n) => addDays(baseDate, n)),
    times: [...new Set([-1, 0, 1].map((n) => addHours(baseTime, n)))],
  };
}

function slotCounts(g) {
  const map = new Map();
  for (const v of g.timeVotes || []) {
    const k = `${v.date} ${v.time}`;
    map.set(k, [...(map.get(k) || []), v.userId]);
  }
  return map;
}

export function bestSlot(g) {
  const { days, times } = gridOf(g);
  const counts = slotCounts(g);
  let best = null;
  for (const d of days) for (const t of times) {
    const n = (counts.get(`${d} ${t}`) || []).length;
    if (n > 0 && (!best || n > best.n)) best = { date: d, time: t, n };
  }
  return best;
}

export function WhenWorks({ g, onToast }) {
  const { days, times } = gridOf(g);
  const counts = slotCounts(g);
  const me = getState().me.id;
  const eligible = g.people.filter((p) => p.rsvp !== 'not_going');
  const open = votingState(g) === 'open';
  const best = bestSlot(g);
  const [busy, setBusy] = useState('');
  const today = isoDay(new Date());

  const toggle = async (d, t, mine) => {
    setBusy(`${d} ${t}`);
    try {
      await toggleTime(g.id, d, t, !mine);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="card ev-when-card">
      <h2>When works?</h2>
      <p className="muted small">{open ? 'Tap the times you can make. Darker means more people can make it.' : 'Darker means more people could make it.'}</p>
      <div className="ev-grid" style={{ gridTemplateColumns: `auto repeat(${days.length}, 1fr)` }} role="grid" aria-label="Times people can make">
        <span />
        {days.map((d) => (
          <span key={d} className="ev-grid-day" role="columnheader">{formatDate(d, { weekday: 'short' })} {parseDate(d).getDate()}</span>
        ))}
        {times.map((t) => (
          <Row key={t}>
            <span className="ev-grid-time" role="rowheader">{formatTime(t)}</span>
            {days.map((d) => {
              const who = counts.get(`${d} ${t}`) || [];
              const mine = who.includes(me);
              const ratio = eligible.length ? who.length / eligible.length : 0;
              const level = who.length === 0 ? 0 : ratio >= 0.99 ? 4 : ratio >= 0.6 ? 3 : ratio >= 0.35 ? 2 : 1;
              const locked = g.chosenPlace && g.date === d && g.time === t;
              const top = !g.chosenPlace && best && best.date === d && best.time === t;
              const past = d < today;
              const names = who.map((id) => g.people.find((p) => p.id === id)?.name.split(' ')[0]).filter(Boolean).join(', ');
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  className={`ev-cell l${level} ${mine ? 'mine' : ''} ${locked || top ? 'pick' : ''}`}
                  disabled={!open || past || busy === `${d} ${t}`}
                  aria-pressed={mine}
                  title={names ? `Can make it: ${names}` : 'Nobody yet'}
                  aria-label={`${formatDate(d)} ${formatTime(t)}: ${who.length} of ${eligible.length} can make it${mine ? ', including you' : ''}`}
                  onClick={() => toggle(d, t, mine)}
                >
                  {who.length}/{eligible.length}
                  {mine && <Icon name="check" size={12} stroke={2.6} className="ev-cell-me" />}
                </button>
              );
            })}
          </Row>
        ))}
      </div>
      <p className="muted small ev-grid-note"><Icon name="check" size={12} stroke={2.6} /> = you can make it{best && !g.chosenPlace ? ` · Best so far: ${formatDate(best.date)}, ${formatTime(best.time)}` : ''}</p>
    </section>
  );
}
const Row = ({ children }) => <>{children}</>;

// ── Lock it in ────────────────────────────────────────────────
export function LockIn({ g, onToast }) {
  const places = placesOf(g);
  const status = votingState(g);
  const leader = leadingId(places);
  const best = bestSlot(g);
  const { days, times } = gridOf(g);
  const host = g.people.find((p) => p.isHost);
  // Until the host picks, follow the votes (leading place, best time).
  const [placeId, setPlaceId] = useState('');
  const [slotPick, setSlot] = useState('');
  const slot = slotPick || (best ? `${best.date} ${best.time}` : `${g.date} ${g.time}`);
  const [busy, setBusy] = useState(false);
  const slots = useMemo(() => {
    const list = days.flatMap((d) => times.map((t) => `${d} ${t}`));
    return list.includes(`${g.date} ${g.time}`) ? list : [`${g.date} ${g.time}`, ...list];
  }, [days, times, g.date, g.time]);
  const chosen = places.find((p) => p.id === g.chosenPlace);
  const picked = places.find((p) => p.id === placeId) || places.find((p) => p.id === leader) || places[0];

  const slotLabel = (s) => {
    const [d, t] = s.split(' ');
    return `${formatDate(d)} · ${formatTime(t)}`;
  };

  const confirm = async () => {
    if (!picked) return;
    const [date, time] = slot.split(' ');
    setBusy(true);
    try {
      await lockIn(g, {
        placeId: picked.id,
        placeName: picked.name,
        location: picked.sample ? `${picked.name}, ${picked.sample.address}` : picked.name,
        date,
        time,
      });
      const fresh = getState().gatherings.find((x) => x.id === g.id);
      if (fresh) downloadCalendarEvent(fresh);
      onToast(`Locked in ${picked.name}. Calendar file downloaded.`);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const reopen = async () => {
    if (!window.confirm('Reopen voting? People can change their votes again.')) return;
    try {
      await reopenVoting(g);
      onToast('Voting is open again');
    } catch (e) {
      onToast(e.message, 'error');
    }
  };

  if (status === 'locked') {
    return (
      <section className="ev-lock">
        <h2>It’s decided</h2>
        <p className="ev-lock-line">{chosen?.name || 'A place'} · {formatDate(g.date)} · {formatTime(g.time)}</p>
        <p className="ev-lock-note">{chosen?.sample ? `${chosen.sample.address} · sample restaurant` : g.location}</p>
        <button type="button" className="btn btn-coral btn-block" onClick={() => downloadCalendarEvent(g)}><Icon name="calendarPlus" /> Add to calendar</button>
        <div className="ev-lock-links">
          {chosen?.url && <a href={chosen.url} target="_blank" rel="noopener noreferrer">Open booking page</a>}
          {g.isHost && <button type="button" onClick={reopen}>Reopen voting</button>}
        </div>
      </section>
    );
  }

  if (!g.isHost) {
    return (
      <section className="ev-lock">
        <h2>Waiting on {host?.name.split(' ')[0] || 'the host'}</h2>
        <p className="ev-lock-note">
          {status === 'closed' ? 'Voting has closed.' : 'Vote on places and times.'} {host?.name.split(' ')[0] || 'The host'} picks the final place and time, and it shows up here for everyone.
        </p>
      </section>
    );
  }

  return (
    <section className="ev-lock">
      <h2>Ready to lock it in?</h2>
      {places.length === 0 ? (
        <p className="ev-lock-note">Add at least one place first.</p>
      ) : (
        <>
          <div className="ev-lock-pick">
            <label>
              <span className="sr-only">Place</span>
              <select value={picked?.id} onChange={(e) => setPlaceId(e.target.value)}>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.yes.length} yes)</option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Time</span>
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {slots.map((s) => (
                  <option key={s} value={s}>{slotLabel(s)}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="ev-lock-note">Voting closes and everyone sees the place and time here. Nothing is texted or emailed; you get a calendar file to share.</p>
          <button type="button" className="btn btn-coral btn-block" onClick={confirm} disabled={busy}>
            <Icon name="calendarPlus" /> {busy ? 'Saving…' : 'Confirm and add to calendar'}
          </button>
          {picked?.url && <div className="ev-lock-links"><a href={picked.url} target="_blank" rel="noopener noreferrer">Open booking page</a></div>}
        </>
      )}
    </section>
  );
}

