import { Photo } from '../components/ui.jsx';
import { coverFor } from '../lib/photos.js';
// New / edit gathering — v2 (Figma "App · Create gathering").
// #/new, #/new/eatout, #/new/again/<id> (pre-filled from a past gathering), #/g/<id>/edit.
import { useState } from 'react';
import { Avatar, Icon, Switch } from '../components/ui.jsx';
import {
  createGathering,
  DEFAULT_SLOTS,
  deleteGathering,
  editGatheringDetails,
  getState,
  inviteFriends,
  inviteLink,
  knownPeople,
} from '../lib/store.js';
import { CATEGORIES, formatDate, formatTime } from '../lib/format.js';
import { downloadCalendarEvent } from '../lib/calendar.js';
import { go } from '../lib/router.js';

export default function GatheringForm({ state, existing, onToast, defaultKind = 'potluck', template }) {
  // Only the host can edit details.
  if (existing && !existing.isHost) {
    return (
      <div className="empty-page">
        <h1 className="h1">Only the host can edit this</h1>
        <a href={`#/g/${existing.id}`} className="btn btn-ink"><Icon name="chevronLeft" /> Back to gathering</a>
      </div>
    );
  }
  return <Form state={state} existing={existing} onToast={onToast} defaultKind={defaultKind} template={template} />;
}

// Date → "YYYY-MM-DDTHH:MM" in local time, for <input type="datetime-local">.
function toLocalInput(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}


function Form({ state, existing, onToast, defaultKind, template }) {
  const editing = Boolean(existing);
  const from = existing || template;
  const [v, setV] = useState(() =>
    from
      ? {
          kind: existing ? existing.kind : 'potluck', // "Plan again" always makes a potluck
          name: from.name,
          // "Plan again" copies everything except the date.
          date: editing ? existing.date : '',
          time: from.time,
          location: from.location,
          description: from.description || '',
          accessNote: from.accessNote || '',
          slots: { ...DEFAULT_SLOTS, ...from.slots },
          voteClosesAt: editing && existing.voteClosesAt ? toLocalInput(existing.voteClosesAt) : '',
        }
      : { kind: defaultKind, name: '', date: '', time: '18:30', location: '', description: '', accessNote: '', slots: { ...DEFAULT_SLOTS }, voteClosesAt: '' }
  );
  const [invited, setInvited] = useState([]); // ids of people you've gathered with
  const [addToCal, setAddToCal] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const friends = editing ? [] : knownPeople(state.gatherings);
  // "Getting there" needs migration-10; shown once any gathering has the column.
  const accessOn = state.features.access;
  const [initialDeadline] = useState(() => (editing && existing.voteClosesAt ? toLocalInput(existing.voteClosesAt) : ''));
  const canInviteFriends = !editing && state.features.wall && friends.length > 0;

  const set = (key) => (e) => {
    setV((x) => ({ ...x, [key]: e.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };
  const bump = (key, d) =>
    setV((x) => ({ ...x, slots: { ...x.slots, [key]: Math.max(0, Math.min(20, (x.slots[key] || 0) + d)) } }));
  const toggleFriend = (id) => setInvited((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (!v.name.trim()) err.name = 'Give your gathering a name.';
    if (!v.date) err.date = 'Pick a date.';
    if (!v.time) err.time = 'Pick a time.';
    if (!v.location.trim()) err.location = 'Add a location.';
    if (v.kind === 'eatout' && v.voteClosesAt && new Date(v.voteClosesAt).getTime() <= Date.now() && v.voteClosesAt !== initialDeadline)
      err.voteClosesAt = 'Pick a time in the future, or leave it empty.';
    setErrors(err);
    if (Object.values(err).some(Boolean)) {
      document.querySelector('.has-error input')?.focus();
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await editGatheringDetails(existing.id, v);
        onToast('Details saved');
        go(`/g/${existing.id}`);
        return;
      }
      const id = await createGathering(v);
      let added = 0;
      let inviteError = '';
      if (invited.length) {
        try {
          added = await inviteFriends(id, invited);
        } catch (err2) {
          inviteError = err2.message;
        }
      }
      const g = getState().gatherings.find((x) => x.id === id);
      if (g && addToCal) downloadCalendarEvent(g);
      let copied = false;
      if (g) {
        try {
          await navigator.clipboard.writeText(inviteLink(g));
          copied = true;
        } catch {
          copied = false;
        }
      }
      if (inviteError) {
        onToast(`Gathering created, but friends weren’t added: ${inviteError}`, 'error');
      } else {
        const who = added ? ` ${added} ${added === 1 ? 'friend' : 'friends'} added.` : '';
        onToast(copied ? `Gathering created. Invite link copied.${who}` : `Gathering created.${who}`);
      }
      // If the link couldn't be copied, open the invite panel so it's easy to share.
      go(copied ? `/g/${id}` : `/g/${id}/invite`);
    } catch (error) {
      onToast(error.message, 'error');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${existing.name}” for everyone? Its dishes and shared needs will be removed.`)) return;
    setBusy(true);
    try {
      await deleteGathering(existing.id);
      onToast('Gathering deleted');
      go('/');
    } catch (error) {
      onToast(error.message, 'error');
      setBusy(false);
    }
  };

  const totalSlots = Object.values(v.slots).reduce((a, b) => a + b, 0);
  const back = editing ? `#/g/${existing.id}` : '#/gatherings';
  const err = (key) => (errors[key] ? <p className="field-error">{errors[key]}</p> : null);

  return (
    <div className="page nf">
      <a href={back} className="back-link"><Icon name="chevronLeft" size={16} /> {editing ? existing.name : 'My gatherings'}</a>
      <header className="nf-head">
        <h1 className="h1">{editing ? 'Edit gathering' : 'New gathering'}</h1>
        <p className="lede">
          {template
            ? `Planning again from “${template.name}”. Pick a new date; guests, dishes and needs start fresh.`
            : editing
              ? 'Changes show up for everyone in the gathering.'
              : 'Set it up, then share one link. Guests reply and choose what they share.'}
        </p>
      </header>

      <form className="nf-cols" onSubmit={submit} noValidate>
        <div className="nf-main">
          {/* Eat out was removed from the design (Nov 30 Figma), so new gatherings are
              always potlucks. Existing eat-out gatherings keep their type when edited. */}
          {/* Basics */}
          <section className="card nf-card">
            <h2>The basics</h2>
            <div className={`field ${errors.name ? 'has-error' : ''}`}>
              <label htmlFor="name">Name</label>
              <input id="name" value={v.name} onChange={set('name')} placeholder={v.kind === 'eatout' ? 'Birthday dinner for Sam' : 'Friday potluck at Lynn’s'} />
              {err('name')}
            </div>
            <div className="row-2">
              <div className={`field ${errors.date ? 'has-error' : ''}`}>
                <label htmlFor="date">Date</label>
                <input id="date" type="date" value={v.date} onChange={set('date')} />
                {err('date')}
              </div>
              <div className={`field ${errors.time ? 'has-error' : ''}`}>
                <label htmlFor="time">Time</label>
                <input id="time" type="time" value={v.time} onChange={set('time')} />
                {err('time')}
              </div>
            </div>
            <div className={`field ${errors.location ? 'has-error' : ''}`}>
              <label htmlFor="location">{v.kind === 'eatout' ? 'Area or meeting spot' : 'Where'}</label>
              <input id="location" value={v.location} onChange={set('location')} placeholder={v.kind === 'eatout' ? 'Lawrenceville, or “decide together”' : '412 S Craig St, Pittsburgh'} />
              {errors.location ? err('location') : <p className="field-hint">Only people in the gathering can see this.</p>}
            </div>
            {v.kind === 'eatout' && state.features.votes && (
              <div className={`field ${errors.voteClosesAt ? 'has-error' : ''}`}>
                <label htmlFor="voteClosesAt">Voting closes <span className="optional">(optional)</span></label>
                <input id="voteClosesAt" type="datetime-local" value={v.voteClosesAt} onChange={set('voteClosesAt')} />
                {errors.voteClosesAt ? err('voteClosesAt') : <p className="field-hint">After this, people can’t change votes on places and times. You can still lock it in any time.</p>}
              </div>
            )}
            {accessOn && (
              <div className="field">
                <label htmlFor="accessNote">Getting there <span className="optional">(optional)</span></label>
                <input id="accessNote" value={v.accessNote} onChange={set('accessNote')} maxLength={300} placeholder="e.g. Step-free entrance at the side door. Elevator to the 2nd floor. Street parking." />
                <p className="field-hint">Stairs, elevator, step-free entrance, parking, buzzer. Helps guests who use a wheelchair or can’t do stairs.</p>
              </div>
            )}
            <div className="field">
              <label htmlFor="description">Note to guests <span className="optional">(optional)</span></label>
              <textarea id="description" rows={2} value={v.description} onChange={set('description')} placeholder="Bring a dish and list what’s in it. We’ll sort the rest out together." />
            </div>
          </section>

          {/* What to bring */}
          {v.kind !== 'eatout' && (
            <section className="card nf-card">
              <h2>What to bring</h2>
              <p className="muted small">Open spots show on the dish board so guests can claim them. {totalSlots} {totalSlots === 1 ? 'dish' : 'dishes'} planned.</p>
              <div className="nf-slots">
                {CATEGORIES.map((c) => (
                  <div key={c.key} className="nf-slot">
                    <span>{c.plural}</span>
                    <div className="stepper">
                      <button type="button" onClick={() => bump(c.key, -1)} aria-label={`Fewer ${c.plural}`}>−</button>
                      <output aria-live="polite">{v.slots[c.key]}</output>
                      <button type="button" onClick={() => bump(c.key, 1)} aria-label={`More ${c.plural}`}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {v.kind === 'eatout' && (
            <p className="notice"><Icon name="info" size={16} /> <span>{state.features.votes ? 'After creating, everyone can suggest places and vote. You can also pick from sample restaurants in Explore.' : 'After creating, add places to the shortlist from Explore. Restaurants there are sample data for now.'}</span></p>
          )}

          {/* Who's invited */}
          {!editing && (
            <section className="card nf-card">
              <h2>Who’s invited?</h2>
              <div className="nf-link">
                <Icon name="link" size={18} />
                <span>
                  <strong>Invite link</strong>
                  <small>Your link is made when you create the gathering, and copied for you to text or message. Anyone with it can sign in and join.</small>
                </span>
              </div>
              {canInviteFriends && (
                <>
                  <p className="nf-friends-title">Or add people you’ve gathered with</p>
                  <div className="nf-friends">
                    {friends.map((f) => (
                      <label key={f.id} className={`nf-friend ${invited.includes(f.id) ? 'on' : ''}`}>
                        <input type="checkbox" checked={invited.includes(f.id)} onChange={() => toggleFriend(f.id)} />
                        <Avatar name={f.name} tone="mint" size={32} />
                        <span>
                          <strong>{f.name}</strong>
                          <small>{f.count} {f.count === 1 ? 'gathering' : 'gatherings'} together</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="field-hint">They’ll see it in their gatherings as “Reply needed”. Nothing is texted or emailed.</p>
                </>
              )}
            </section>
          )}

          <div className="nf-actions">
            <label className="nf-cal">
              <Switch on={addToCal} onChange={setAddToCal} label="Add to my calendar after creating" />
              <span>Add to my calendar after {editing ? 'saving' : 'creating'}</span>
            </label>
            <span className="nf-buttons">
              {editing && (
                <button type="button" className="btn btn-ghost danger" onClick={remove} disabled={busy}><Icon name="trash" size={16} /> Delete</button>
              )}
              <a href={back} className="btn btn-outline">Cancel</a>
              <button type="submit" className="btn btn-coral" disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Save details' : 'Create and get link'}
              </button>
            </span>
          </div>
        </div>

        {/* Preview */}
        <aside className="nf-side">
          <p className="eyebrow">Guests will see</p>
          <div className="card nf-preview">
            <Photo photo={coverFor(v.name || 'Your gathering')} width={600} />
            <div className="nf-preview-body">
              <span className={`gp-pill ${v.kind === 'eatout' ? 'ink' : 'yellow'}`}>{v.kind === 'eatout' ? 'Eat out' : 'Potluck'}</span>
              <h3>{v.name || 'Your gathering'}</h3>
              <p><Icon name="calendar" size={16} /> {v.date ? formatDate(v.date, { weekday: 'long', month: 'short', day: 'numeric' }) : 'Date'} · {v.time ? formatTime(v.time) : 'Time'}</p>
              <p><Icon name="pin" size={16} /> {v.location || 'Location'}</p>
              {v.description && <p className="nf-preview-note">{v.description}</p>}
              <p className="nf-preview-host">
                <Avatar name={state.me.name || 'You'} tone="coral" size={28} />
                <span>Hosted by {state.me.name || 'you'}</span>
              </p>
              <div className="nf-preview-rsvp" aria-hidden="true">
                <span className="btn btn-coral btn-sm">I’m going</span>
                <span className="btn btn-outline btn-sm">Can’t go</span>
              </div>
              <p className="muted small">Preview only. Guests reply on their own page.</p>
            </div>
          </div>
          <p className="muted small nf-privacy"><Icon name="lock" size={14} /> Guests choose which dietary needs to share. Only people in this gathering can see them.</p>
        </aside>
      </form>
    </div>
  );
}
