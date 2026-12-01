import { Photo } from '../components/ui.jsx';
import { coverFor } from '../lib/photos.js';
// Gathering page — v2 (Figma "App · Gathering page").
// One page: hero, dish board (or restaurant shortlist for eat-out), guest list,
// what the group can eat, and the Wall. The older detail views stay reachable:
// #/g/<id>/needs (compare dishes against needs) and #/g/<id>/activity.
import { useEffect, useState } from 'react';
import { Avatar, avatarTone, Icon, NeedTag, SafetyNote } from '../components/ui.jsx';
import DishStatus, { kindWord } from '../components/DishStatus.jsx';
import InvitePanel from '../components/InvitePanel.jsx';
import SharePanel from '../components/SharePanel.jsx';
import RestaurantCard from '../components/RestaurantCard.jsx';
import { EatOutHero, LockIn, PlaceVoting, WhenWorks } from '../components/EatOutVote.jsx';
import Needs from '../components/Needs.jsx';
import NeedPanel from '../components/NeedPanel.jsx';
import { restaurantById } from '../lib/restaurants.js';
import { CHECK_LIMITS, checkDish, NEED_KINDS } from '../lib/matching.js';
import { useStore, canEditDish, claimDish, deleteWallPost, dishThread, leaveGathering, personName, postToWall, removeGuest, setRsvp } from '../lib/store.js';
import { go } from '../lib/router.js';
import { planning } from '../lib/summary.js';
import { CATEGORIES, formatDate, formatTime, timeAgo } from '../lib/format.js';
import { downloadCalendarEvent } from '../lib/calendar.js';

export default function Gathering({ g, tab, onToast, state }) {
  const eatout = g.kind === 'eatout';
  const rsvpOn = state.features.rsvp;
  // panel: null | { type: 'need', need } | { type: 'share' } | { type: 'newNeed' } | { type: 'invite' }
  const [panel, setPanel] = useState(null);
  useEffect(() => {
    if (tab === 'invite') setPanel({ type: 'invite' });
    if (tab === 'share') setPanel({ type: 'share' });
  }, [tab]);
  const close = () => {
    setPanel(null);
    if (tab === 'invite' || tab === 'share') go(`/g/${g.id}`);
  };
  // You can only edit your own needs. A new need opens "What you share here".
  const openNeed = (need) => {
    if (need && g.people.find((p) => p.id === need.personId)?.isMe === false) return;
    setPanel(need ? { type: 'need', need } : { type: 'share' });
  };
  const openInvite = () => setPanel({ type: 'invite' });

  const panels = (
    <>
      {panel?.type === 'need' && <NeedPanel key={panel.need?.id || 'new'} g={g} need={panel.need} onClose={close} onToast={onToast} />}
      {panel?.type === 'share' && (
        <SharePanel g={g} state={state} onClose={close} onToast={onToast} onAddNew={() => setPanel({ type: 'newNeed' })} />
      )}
      {panel?.type === 'newNeed' && (
        <NeedPanel key="new-profile" mode="profile" shareTo={g} g={g} onClose={() => setPanel({ type: 'share' })} onToast={onToast} />
      )}
      {panel?.type === 'invite' && <InvitePanel g={g} onClose={close} onToast={onToast} />}
    </>
  );

  // Detail views kept from v1
  if (tab === 'needs' || tab === 'activity') {
    return (
      <div className="page">
        <a href={`#/g/${g.id}`} className="back-link"><Icon name="chevronLeft" size={16} /> {g.name}</a>
        <h1 className="gp-sub-title">{tab === 'needs' ? 'Compare dishes against needs' : 'Activity'}</h1>
        {tab === 'needs' ? <Needs g={g} openNeed={openNeed} /> : <ActivityList g={g} />}
        <SafetyNote />
        {panels}
      </div>
    );
  }

  // Eat out with voting (migration-7): Figma "App · Eat out vote".
  if (eatout && state.features.votes) {
    return (
      <div className="page gp ev">
        <EatOutHero
          g={g}
          rsvpOn={rsvpOn}
          rsvpBar={rsvpOn && !g.isHost ? <RsvpBar g={g} onToast={onToast} /> : null}
          actions={<HeroActions g={g} onToast={onToast} openInvite={openInvite} label="Share vote link" />}
        />
        <div className="gp-cols ev-cols">
          <div className="gp-main">
            <PlaceVoting g={g} onToast={onToast} />
          </div>
          <aside className="gp-side">
            <WhenWorks g={g} onToast={onToast} />
            <LockIn key={`${g.chosenPlace}-${g.restaurantIds.length + g.customPlaces.length}`} g={g} onToast={onToast} />
          </aside>
        </div>
        <div className="gp-cols ev-lower">
          <div className="gp-main">{state.features.wall && <Wall g={g} onToast={onToast} />}</div>
          <aside className="gp-side">
            <GuestList g={g} rsvpOn={rsvpOn} onToast={onToast} openInvite={openInvite} />
            <GroupNeeds g={g} openNeed={openNeed} />
          </aside>
        </div>
        <SafetyNote />
        {panels}
      </div>
    );
  }

  return (
    <div className="page gp">
      <Hero g={g} rsvpOn={rsvpOn} onToast={onToast} openInvite={openInvite} />

      <div className="gp-cols">
        <div className="gp-main">
          {eatout ? <Shortlist g={g} /> : <DishBoard g={g} onToast={onToast} />}
          {state.features.wall && <Wall g={g} onToast={onToast} />}
        </div>
        <aside className="gp-side">
          <GuestList g={g} rsvpOn={rsvpOn} onToast={onToast} openInvite={openInvite} />
          <GroupNeeds g={g} openNeed={openNeed} />
        </aside>
      </div>

      <SafetyNote />
      {panels}
    </div>
  );
}

// ── Hero ──────────────────────────────────────────────────────
const longDate = (iso) => formatDate(iso, { weekday: 'long', month: 'short', day: 'numeric' });

function RolePill({ g, rsvpOn }) {
  if (g.isHost) return <span className="gp-pill coral">You’re hosting</span>;
  if (!rsvpOn) return <span className="gp-pill sage">You’re invited</span>;
  const r = g.people.find((p) => p.isMe)?.rsvp;
  if (r === 'going') return <span className="gp-pill sage">You’re going</span>;
  if (r === 'not_going') return <span className="gp-pill neutral">You can’t go</span>;
  if (r === 'maybe') return <span className="gp-pill neutral">You’re not sure yet</span>;
  return <span className="gp-pill yellow">Reply needed</span>;
}

function peopleSummary(g, rsvpOn) {
  if (!rsvpOn) return `${g.people.length} ${g.people.length === 1 ? 'person' : 'people'}`;
  const going = g.people.filter((p) => p.rsvp === 'going').length;
  const out = g.people.filter((p) => p.rsvp === 'not_going').length;
  const maybe = g.people.filter((p) => p.rsvp === 'maybe').length;
  const waiting = g.people.filter((p) => !p.rsvp).length;
  return [`${going} going`, maybe && `${maybe} not sure yet`, out && `${out} can’t go`, waiting && `${waiting} ${waiting === 1 ? 'hasn’t' : 'haven’t'} replied`]
    .filter(Boolean)
    .join(' · ');
}

function HeroActions({ g, onToast, openInvite, label = 'Share invite link' }) {
  const leave = async () => {
    if (!window.confirm(`Leave “${g.name}”? Your shared needs here will be removed and your dishes become unclaimed.`)) return;
    try {
      await leaveGathering(g.id);
      onToast('You left the gathering');
      go('/');
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  return (
    <div className="gp-actions">
      <button type="button" className="btn btn-outline" onClick={openInvite}><Icon name="share" /> {label}</button>
      <button type="button" className="btn btn-ghost" onClick={() => downloadCalendarEvent(g)}><Icon name="calendarPlus" /> Calendar</button>
      {g.isHost ? (
        <a href={`#/g/${g.id}/edit`} className="btn btn-ghost"><Icon name="pencil" size={16} /> Edit</a>
      ) : (
        <button type="button" className="btn btn-ghost" onClick={leave}>Leave</button>
      )}
    </div>
  );
}

function Hero({ g, rsvpOn, onToast, openInvite }) {
  const leave = async () => {
    if (!window.confirm(`Leave “${g.name}”? Your shared needs here will be removed and your dishes become unclaimed.`)) return;
    try {
      await leaveGathering(g.id);
      onToast('You left the gathering');
      go('/');
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  const others = g.people.filter((p) => !p.isMe);
  return (
    <section className="gp-hero">
      <Photo photo={coverFor(g.name)} width={1000} className="gp-cover" />
      <div className="gp-hero-info">
        <p className="gp-pills">
          <span className={`gp-pill ${g.kind === 'eatout' ? 'ink' : 'yellow'}`}>{g.kind === 'eatout' ? 'Eat out' : 'Potluck'}</span>
          <RolePill g={g} rsvpOn={rsvpOn} />
        </p>
        <h1 className="gp-title">{g.name}</h1>
        <p className="gp-line"><Icon name="calendar" size={18} /> {longDate(g.date)} · {formatTime(g.time)}</p>
        <p className="gp-line"><Icon name="pin" size={18} /> {g.location}</p>
        {g.description && <p className="gp-desc">{g.description}</p>}
        {g.accessNote && <p className="gp-line gp-access"><Icon name="pin" size={18} /> <span><strong>Getting there:</strong> {g.accessNote}</span></p>}
        <p className="gp-people">
          {others.length > 0 && (
            <span className="avatar-stack">
              {others.slice(0, 5).map((p) => <Avatar key={p.id} name={p.name} tone={avatarTone(g, p.id)} size={34} />)}
            </span>
          )}
          {peopleSummary(g, rsvpOn)}
        </p>
        {rsvpOn && !g.isHost && <RsvpBar g={g} onToast={onToast} />}
        <div className="gp-actions">
          <button type="button" className="btn btn-coral" onClick={openInvite}><Icon name="share" /> Share invite link</button>
          <button type="button" className="btn btn-outline" onClick={() => downloadCalendarEvent(g)}><Icon name="calendarPlus" /> Add to calendar</button>
          {g.isHost ? (
            <a href={`#/g/${g.id}/edit`} className="btn btn-outline"><Icon name="pencil" size={16} /> Edit</a>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={leave}>Leave</button>
          )}
        </div>
      </div>
    </section>
  );
}

// Your RSVP (guests only; the host is always going)
function RsvpBar({ g, onToast }) {
  const [busy, setBusy] = useState(false);
  const mine = g.people.find((p) => p.isMe)?.rsvp ?? null;
  const reply = async (status) => {
    setBusy(true);
    try {
      await setRsvp(g.id, status);
      onToast(status === 'going' ? 'You’re going!' : 'Got it — marked as can’t make it');
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rsvp-bar">
      <span>{mine === 'going' ? 'You’re going.' : mine === 'not_going' ? 'You said you can’t make it.' : mine === 'maybe' ? 'You’re not sure yet.' : 'Are you going?'}</span>
      <button type="button" className={`btn btn-sm ${mine === 'going' ? 'btn-coral' : 'btn-outline'}`} aria-pressed={mine === 'going'} disabled={busy} onClick={() => reply('going')}>I’m going</button>
      {useStore().features.v9 && (
        <button type="button" className={`btn btn-sm ${mine === 'maybe' ? 'btn-ink' : 'btn-outline'}`} aria-pressed={mine === 'maybe'} disabled={busy} onClick={() => reply('maybe')}>Not sure yet</button>
      )}
      <button type="button" className={`btn btn-sm ${mine === 'not_going' ? 'btn-ink' : 'btn-outline'}`} aria-pressed={mine === 'not_going'} disabled={busy} onClick={() => reply('not_going')}>Can’t go</button>
    </div>
  );
}

// ── Dish board ────────────────────────────────────────────────
function DishBoard({ g, onToast }) {
  const questionsOn = useStore().features.dishQuestions;
  const plan = planning(g);
  const hasNeeds = g.needs.length > 0;
  const openSpots = plan.rows.filter((r) => r.open > 0);
  const claim = async (dish) => {
    try {
      await claimDish(g.id, dish);
      onToast(`You’re bringing ${dish.name}`);
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  return (
    <section className="card gp-card">
      <div className="gp-card-head">
        <span>
          <h2>Dish board</h2>
          <p className="muted">
            {plan.claimed} of {Math.max(plan.totalWant, plan.total)} dishes claimed{plan.open ? ` · ${plan.open} open` : ''}
          </p>
        </span>
        <a href={`#/g/${g.id}/dish/new`} className="btn btn-ink btn-sm">Add a dish</a>
      </div>

      {!hasNeeds && g.dishes.length > 0 && (
        <p className="gp-banner"><Icon name="alert" size={16} /> Nobody has shared a dietary need yet, so dishes aren’t being checked.</p>
      )}
      {g.dishes.length === 0 && (
        <div className="gp-empty-box">
          <strong>No dishes yet</strong>
          <span>Claim an open spot or add a dish. We’ll check it against what the group shared.</span>
        </div>
      )}

      {g.dishes.map((d) => {
        const check = checkDish(d, g.needs);
        const affected = [...new Map(check.conflicts.map((c) => [c.need.id, c.need])).values()];
        const cat = CATEGORIES.find((c) => c.key === d.category);
        const bringer = d.bringerId ? personName(g, d.bringerId) : null;
        const editable = canEditDish(g, d);
        const thread = questionsOn ? dishThread(g, d) : null;
        const meId = g.people.find((p) => p.isMe)?.id;
        const waitingOnMe = thread?.waiting && thread.answerer === meId;
        return (
          <article key={d.id} className="gp-dish">
            <div className="gp-dish-top">
              <span className="photo-ph gp-thumb" aria-hidden="true"><Icon name="camera" size={16} /></span>
              <span className="gp-dish-name">
                <a href={`#/g/${g.id}/dish/${d.id}`}>{d.name}</a>
                <small>{bringer ? `${bringer === 'You' ? 'You’re' : `${bringer} is`} bringing this` : 'Unclaimed'} · {cat?.label}</small>
              </span>
              <DishStatus check={check} hasNeeds={hasNeeds} />
            </div>
            {d.ingredients.length > 0 ? (
              <p className="gp-ings">{d.ingredients.map((i) => i.name + (i.unsure ? ' (not sure)' : '')).join(', ')}</p>
            ) : (
              <p className="gp-ings warn-text">No ingredients listed yet.</p>
            )}
            {affected.length > 0 && (
              <div className="gp-affects">
                {/* P3.4 ethics fix: flag the dish, not the person (no names on the board) */}
                {[...new Map(affected.map((n) => [`${n.kind}:${n.label.toLowerCase()}`, n])).values()].map((n) => (
                  <NeedTag key={n.id} v2 label={<>{n.label} <span className="kind-word">{kindWord(n.kind)}</span></>} kind={n.kind} />
                ))}
                <span className="muted">
                  affects {new Set(affected.map((n) => n.personId)).size} {new Set(affected.map((n) => n.personId)).size === 1 ? 'guest' : 'guests'}
                </span>
              </div>
            )}
            {check.dislikes.length > 0 && (
              <p className="gp-note">
                <Icon name="minusCircle" size={16} />
                Has {[...new Set(check.dislikes.map((c) => c.need.label.toLowerCase()))].join(', ')}, which{' '}
                {new Set(check.dislikes.map((c) => c.need.personId)).size === 1 ? 'a guest skips' : `${new Set(check.dislikes.map((c) => c.need.personId)).size} guests skip`}{' '}
                (a dislike, not a warning)
              </p>
            )}
            {check.vague.map((v) => (
              <p key={v.ingredientId} className="gp-note"><Icon name="help" size={16} /> {v.ingredientName}: {v.hint}</p>
            ))}
            {d.description && <p className="gp-note"><Icon name="message" size={16} /> {d.description}</p>}
            {thread && thread.messages.length > 0 && (
              <a href={`#/g/${g.id}/dish/${d.id}/ask`} className={`gp-dish-q ${waitingOnMe ? 'mine' : ''}`}>
                <Icon name="message" size={16} />
                {thread.messages.length} {thread.messages.length === 1 ? 'message' : 'messages'}
                {thread.waiting ? (waitingOnMe ? ' · waiting for your reply' : ' · waiting for a reply') : ''}
              </a>
            )}
            <div className="gp-dish-actions">
              {!d.bringerId && !editable && (
                <button type="button" className="btn btn-coral btn-sm" onClick={() => claim(d)}><Icon name="check" size={14} /> I’ll bring it</button>
              )}
              <a href={`#/g/${g.id}/dish/${d.id}`} className="btn btn-ghost btn-sm">{editable ? 'Edit' : 'Details'}</a>
              {thread && thread.answerer !== meId && (
                <a href={`#/g/${g.id}/dish/${d.id}/ask`} className="btn btn-ghost btn-sm"><Icon name="message" size={14} /> Ask a question</a>
              )}
            </div>
          </article>
        );
      })}

      {openSpots.length > 0 && (
        <div className="gp-open">
          {openSpots.map((r) => (
            <a key={r.key} href={`#/g/${g.id}/dish/new/${r.key}`} className="gp-open-spot">
              <Icon name="plus" size={18} />
              <span>{r.open} {r.label.toLowerCase()} {r.open === 1 ? 'spot' : 'spots'} open</span>
              <span className="link-coral">Claim</span>
            </a>
          ))}
        </div>
      )}
      <p className="gp-foot">
        {CHECK_LIMITS} “No listed conflicts” is not a safety check.{questionsOn ? ' Use “Ask a question” on a dish to check with the person bringing it.' : ''}
      </p>
    </section>
  );
}

// ── Eat out: restaurant shortlist ─────────────────────────────
function Shortlist({ g }) {
  const list = g.restaurantIds.map(restaurantById).filter(Boolean);
  return (
    <section className="card gp-card">
      <div className="gp-card-head">
        <span>
          <h2>Restaurant shortlist</h2>
          <p className="muted">Sample restaurants with made-up menus, checked against what this group shared.</p>
        </span>
        <a href={`#/explore/${g.id}`} className="btn btn-ink btn-sm">Explore</a>
      </div>
      {list.length ? (
        <div className="gp-shortlist">{list.map((r) => <RestaurantCard key={r.id} r={r} g={g} compact />)}</div>
      ) : (
        <p className="muted gp-empty">Nothing shortlisted yet. Explore sample restaurants and add the ones that could work.</p>
      )}
      <p className="gp-foot">Menus here are sample data. Always confirm with staff.</p>
    </section>
  );
}

// ── Guest list ────────────────────────────────────────────────
function GuestList({ g, rsvpOn, onToast, openInvite }) {
  const status = (p) =>
    p.isHost ? 'Hosting' : !rsvpOn ? 'Joined' : p.rsvp === 'going' ? 'Going' : p.rsvp === 'not_going' ? 'Can’t go' : p.rsvp === 'maybe' ? 'Not sure yet' : 'No reply yet';
  const remove = async (p) => {
    if (!window.confirm(`Remove ${p.name} from this gathering? Their shared needs here will be deleted.`)) return;
    try {
      await removeGuest(g.id, p.id, p.name);
      onToast(`Removed ${p.name}`);
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  return (
    <section className="card gp-card">
      <h2>Guest list</h2>
      <p className="muted gp-sub">Every guest can see who’s coming.</p>
      {g.people.map((p) => {
        const needs = g.needs.filter((n) => n.personId === p.id);
        return (
          <div key={p.id} className={`gp-guest ${rsvpOn && p.rsvp === 'not_going' ? 'out' : ''}`}>
            <Avatar name={p.name} tone={avatarTone(g, p.id)} size={38} />
            <span className="gp-guest-name">
              <strong>{p.isMe ? `${p.name} (you)` : p.name}</strong>
              <small>{status(p)}</small>
            </span>
            <span className="gp-guest-needs">
              {needs.slice(0, 2).map((n) => <NeedTag key={n.id} v2 label={n.label} kind={n.kind} hostOnly={n.hostOnly} />)}
              {needs.length > 2 && <span className="muted small">+{needs.length - 2}</span>}
            </span>
            {g.isHost && !p.isMe && (
              <button type="button" className="icon-btn sm gp-remove" onClick={() => remove(p)} aria-label={`Remove ${p.name}`}><Icon name="x" size={14} /></button>
            )}
          </div>
        );
      })}
      {g.people.length === 1 && (
        <button type="button" className="btn btn-outline btn-sm gp-invite-more" onClick={openInvite}><Icon name="share" size={16} /> Share the invite link</button>
      )}
    </section>
  );
}

// ── What the group can eat ────────────────────────────────────
function GroupNeeds({ g, openNeed }) {
  const groups = Object.entries(NEED_KINDS)
    .map(([kind, meta]) => [kind, kind === 'preference' ? 'Diets' : meta.group, g.needs.filter((n) => n.kind === kind)])
    .filter(([, , list]) => list.length);
  // Other people who haven't shared anything (you have the button below for yourself).
  const silent = g.people.filter((p) => !p.isMe && !g.needs.some((n) => n.personId === p.id));
  return (
    <section className="card gp-card">
      <h2>What the group can eat</h2>
      <p className="muted gp-sub">Each guest chose what to share with this gathering. Only people here can see it.</p>
      {groups.length === 0 && <p className="muted gp-empty">Nobody has shared anything yet.</p>}
      {groups.map(([kind, title, list]) => (
        <div key={kind} className="gp-need-group">
          <p className="gp-need-title">{title}</p>
          <div className="gp-need-tags">
            {list.map((n) => {
              const mine = g.people.find((p) => p.id === n.personId)?.isMe;
              return (
                <span key={n.id} className="gp-need-item">
                  <NeedTag v2 label={n.label} kind={n.kind} hostOnly={n.hostOnly} onClick={mine ? () => openNeed(n) : undefined} />{n.kind === 'other' && n.note && <small className="muted">“{n.note}”</small>}
                  {personName(g, n.personId)}
                </span>
              );
            })}
          </div>
        </div>
      ))}
      {silent.length > 0 && groups.length > 0 && (
        <p className="muted small gp-silent">
          {silent.map((p) => personName(g, p.id)).join(', ')} {silent.length === 1 ? 'hasn’t' : 'haven’t'} shared anything. That doesn’t mean they have no needs.
        </p>
      )}
      <div className="gp-need-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => openNeed(null)}><Icon name="lock" size={14} /> Choose what you share</button>
        <a href={`#/g/${g.id}/needs`} className="link-coral">Compare dishes against needs <Icon name="arrowRight" size={16} /></a>
      </div>
    </section>
  );
}

// ── Wall ──────────────────────────────────────────────────────
function Wall({ g, onToast }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const me = g.people.find((p) => p.isMe);
  const [warn, setWarn] = useState(null); // shared needs a draft post mentions
  // P3.4 ethics fix: posting "so Lynn can have some" can out someone's need. Spot
  // shared need words in the draft and ask first; posting is still allowed.
  const mentioned = (body) => {
    const low = body.toLowerCase();
    const needWords = g.needs.filter((n) => !n.hostOnly && n.label.length > 2 && low.includes(n.label.toLowerCase())).map((n) => n.label.toLowerCase());
    // "so Lynn can have some": a guest who shared a need, named next to eating words
    const eating = /(can|can't|can’t|cannot|couldn't|won't) (have|eat)|allerg|intoleran|safe for/.test(low);
    const people = eating
      ? g.people.filter((p) => !p.isMe && g.needs.some((n) => n.personId === p.id) && new RegExp(`\\b${p.name.split(' ')[0].toLowerCase()}\\b`).test(low)).map((p) => `${p.name.split(' ')[0]}’s needs`)
      : [];
    return [...new Set([...needWords, ...people])];
  };
  const send = async (e, force = false) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const hits = mentioned(text);
    if (!force && hits.length) {
      setWarn(hits);
      return;
    }
    setWarn(null);
    setBusy(true);
    try {
      await postToWall(g.id, text);
      setText('');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (post) => {
    if (!window.confirm('Delete this message for everyone?')) return;
    try {
      await deleteWallPost(post.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };
  return (
    <section className="card gp-card gp-wall">
      <div className="gp-card-head">
        <h2>Wall</h2>
        <a href={`#/g/${g.id}/activity`} className="link-coral">Activity log</a>
      </div>
      <form className="gp-wall-input" onSubmit={(e) => send(e)}>
        <Avatar name={me?.name} tone="coral" size={32} />
        <input value={text} onChange={(e) => { setText(e.target.value); setWarn(null); }} placeholder="Write something to the group" aria-label="Write something to the group" maxLength={1000} />
        <button type="submit" className="gp-send" disabled={busy || !text.trim()} aria-label="Post to the wall"><Icon name="send" size={16} /></button>
      </form>
      {warn && (
        <div className="gp-wall-warn" role="alert">
          <Icon name="lock" size={16} />
          <span>
            Your post mentions <strong>{warn.join(', ')}</strong>, which someone shared with this gathering. Everyone here sees the Wall. If it’s about
            one person, consider telling them or the host directly instead.
          </span>
          <span className="gp-wall-warn-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setWarn(null)}>Edit post</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => send(null, true)}>Post anyway</button>
          </span>
        </div>
      )}
      {g.wall.length === 0 && <p className="muted gp-empty">No messages yet. Only people in this gathering can see the Wall.</p>}
      {g.wall.map((post) => {
        const author = g.people.find((p) => p.id === post.authorId);
        const canDelete = author?.isMe || g.isHost;
        return (
          <div key={post.id} className="gp-post">
            <Avatar name={author?.name || '?'} tone={author ? avatarTone(g, author.id) : 'mint'} size={36} />
            <div className="gp-post-text">
              <p className="gp-post-head"><strong>{author ? author.name.split(' ')[0] : 'Former guest'}</strong> <small>{timeAgo(post.at)}</small></p>
              <p className="gp-post-body">{post.body}</p>
            </div>
            {canDelete && <button type="button" className="icon-btn sm gp-remove" onClick={() => remove(post)} aria-label="Delete message"><Icon name="x" size={14} /></button>}
          </div>
        );
      })}
    </section>
  );
}

function ActivityList({ g }) {
  return (
    <div className="narrow-block">
      <p className="muted small">What everyone in this gathering has changed, newest first.</p>
      <div className="card list-card">
        {g.activity.length ? (
          g.activity.map((a) => (
            <div key={a.id} className="activity-row">
              <span className="activity-dot" />
              <span>
                <strong>{a.text}</strong>
                <small>{timeAgo(a.at)}</small>
              </span>
            </div>
          ))
        ) : (
          <p className="muted pad">Nothing yet.</p>
        )}
      </div>
    </div>
  );
}
