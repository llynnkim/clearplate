// My profile — v2 (Figma "App · Profile").
import { useState } from 'react';
import { Avatar, avatarTone, Field, Icon, NeedTag, Switch } from '../components/ui.jsx';
import NeedPanel from '../components/NeedPanel.jsx';
import {
  changePassword,
  DEFAULT_SHARE_PREFS,
  deleteAllSavedNeeds,
  deleteMyAccount,
  deleteProfileNeed,
  downloadMyData,
  isShared,
  personName,
  saveProfileNeed,
  signOut,
  updateProfile,
} from '../lib/store.js';
import { isPast } from '../lib/format.js';
import { go } from '../lib/router.js';

const ROWS = [
  { kind: 'allergy', title: 'Allergies', icon: 'alert', blurb: 'Serious reactions. Shown in red.' },
  { kind: 'intolerance', title: 'Intolerances', icon: 'waves', blurb: 'Foods that make you feel unwell.' },
  { kind: 'preference', title: 'Diets', icon: 'leaf', blurb: 'Choices like vegetarian or halal.' },
  { kind: 'dislike', title: 'Dislikes', icon: 'minusCircle', blurb: 'Foods you’d rather skip. Never a warning.' },
  { kind: 'other', title: 'Something else', icon: 'message', blurb: 'Celiac, diabetes, pregnancy, sobriety… anything that doesn’t fit a box. A note for the host; can be host-only.' },
];
const CROSS_CONTACT = [
  { label: 'Shared fryers', note: 'Fried in the same oil as foods I avoid' },
  { label: 'Shared knives and boards', note: 'Boards, knives and serving spoons' },
];
const PREF_ROWS = [
  ['allergy', 'Allergies'],
  ['intolerance', 'Intolerances'],
  ['preference', 'Diets'],
  ['dislike', 'Dislikes'],
  ['crosscontact', 'Cross-contact'],
  ['other', 'Something else'],
];

export default function Profile({ state, onToast }) {
  const [panel, setPanel] = useState(null); // { need } | { kind }
  const [editing, setEditing] = useState(false);
  const me = state.me;
  const needs = state.profileNeeds;
  const rows = ROWS.filter((r) => (r.kind !== 'dislike' || state.features.wall) && (r.kind !== 'other' || state.features.v9));
  const sharedIn = (id) => state.gatherings.filter((g) => isShared(g, id)).length;

  const run = async (fn, ok) => {
    try {
      await fn();
      if (ok) onToast(ok);
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  const findNeed = (label, kind) => needs.find((n) => n.kind === kind && n.label.toLowerCase() === label.toLowerCase());
  const toggleCross = (c, on) => {
    const existing = findNeed(c.label, 'crosscontact');
    if (on && !existing) run(() => saveProfileNeed({ label: c.label, kind: 'crosscontact', note: c.note, watchFor: [] }), `${c.label} saved. Choose where to share it.`);
    if (!on && existing) {
      const n = sharedIn(existing.id);
      if (n && !window.confirm(`Remove “${c.label}”? It’s shared with ${n} ${n === 1 ? 'gathering' : 'gatherings'} and will be removed there too.`)) return;
      run(() => deleteProfileNeed(existing.id), `Removed ${c.label}`);
    }
  };
  const customCross = needs.filter((n) => n.kind === 'crosscontact' && !CROSS_CONTACT.some((c) => c.label.toLowerCase() === n.label.toLowerCase()));

  const [welcome, setWelcome] = useState(() => {
    try {
      return sessionStorage.getItem('cp-welcome') === '1';
    } catch {
      return false;
    }
  });
  const endWelcome = () => {
    try {
      sessionStorage.removeItem('cp-welcome');
    } catch {
      /* ignore */
    }
    setWelcome(false);
  };

  return (
    <div className="page pf">
      {welcome && (
        <section className="pf-welcome" aria-label="Set up your profile">
          <div>
            <strong>Welcome to ClearPlate. Set up your profile first.</strong>
            <span>Add your food needs once, and choose how they’re shared. Nothing is shared with anyone until you choose.</span>
          </div>
          <a href="#/" className="btn btn-coral btn-sm" onClick={endWelcome}>I’m done, go to Home</a>
        </section>
      )}
      <section className="pf-hero">
        <Avatar name={me.name} tone="coral" size={88} />
        <div className="pf-hero-text">
          <h1>{me.name || 'Your name'}</h1>
          <p>Signed in with {me.email}{me.city ? ` · ${me.city}` : ''}</p>
        </div>
        <button type="button" className="btn btn-outline pf-edit" onClick={() => setEditing((x) => !x)} aria-expanded={editing}>
          <Icon name="pencil" size={16} /> {editing ? 'Close' : 'Edit profile'}
        </button>
      </section>
      {editing && <EditProfile me={me} onDone={() => setEditing(false)} onToast={onToast} run={run} />}

      <div className="pf-cols">
        <section className="card pf-needs">
          <h2>My food needs</h2>
          <p className="muted">Saved once. You choose which gatherings see each one.</p>
          {rows.map((r) => {
            const list = needs.filter((n) => n.kind === r.kind);
            return (
              <div key={r.kind} className="pf-row">
                <div className="pf-row-label">
                  <p className={`pf-row-title k-${r.kind}`}><Icon name={r.icon} size={18} /> {r.title}</p>
                  <p className="muted small">{r.blurb}</p>
                </div>
                <div className="pf-row-tags">
                  {list.length === 0 && <span className="muted pf-none">None added</span>}
                  {list.map((n) => (
                    <NeedTag key={n.id} v2 kind={n.kind} label={n.label} hostOnly={n.hostOnly} onClick={() => setPanel({ need: n })} />
                  ))}
                  <button type="button" className="pf-add" onClick={() => setPanel({ kind: r.kind })} aria-label={`Add ${r.title.toLowerCase()}`}>
                    <Icon name="plus" size={14} /> Add
                  </button>
                </div>
              </div>
            );
          })}
          <div className="pf-row">
            <div className="pf-row-label">
              <p className="pf-row-title"><Icon name="utensils" size={18} /> Cross-contact</p>
              <p className="muted small">Prep details that matter to you. These become questions, not ingredient checks.</p>
            </div>
            <div className="pf-cross">
              {CROSS_CONTACT.map((c) => (
                <label key={c.label} className="pf-cross-row">
                  <span>{c.label}</span>
                  <Switch on={Boolean(findNeed(c.label, 'crosscontact'))} label={c.label} onChange={(v) => toggleCross(c, v)} />
                </label>
              ))}
              {customCross.map((n) => (
                <div key={n.id} className="pf-cross-row">
                  <button type="button" className="pf-cross-custom" onClick={() => setPanel({ need: n })}>{n.label}</button>
                  <Switch on label={n.label} onChange={() => toggleCross({ label: n.label }, false)} />
                </div>
              ))}
              <button type="button" className="pf-add" onClick={() => setPanel({ kind: 'crosscontact' })}><Icon name="plus" size={14} /> Add another</button>
            </div>
          </div>
          <p className="muted small pf-tip">Tap a tag to edit it, add words to watch for, or remove it.</p>
        </section>

        <aside className="pf-side">
          <SharingCard state={state} run={run} />
          <AccountCard me={me} onToast={onToast} />
          <DataPrivacyCard state={state} onToast={onToast} />
        </aside>
      </div>

      {panel && (
        <NeedPanel key={panel.need?.id || `new-${panel.kind}`} mode="profile" need={panel.need} defaultKind={panel.kind} onClose={() => setPanel(null)} onToast={onToast} />
      )}
    </div>
  );
}

// ── Sharing with groups ───────────────────────────────────────
function SharingCard({ state, run }) {
  const me = state.me;
  const prefs = { ...DEFAULT_SHARE_PREFS, ...(me.sharePrefs || {}) };
  const upcoming = state.gatherings.filter((g) => !isPast(g.date));
  const myNeeds = state.profileNeeds;
  const setPref = (kind, value) => run(() => updateProfile({ sharePrefs: { ...prefs, [kind]: value } }), 'Saved');
  return (
    <section className="card pf-share">
      <h2>Sharing with groups</h2>
      <div className="pf-fill">
        <span>
          <strong>Fill in my needs when I RSVP</strong>
          <small>Switches them on for you when you join. You still press Share, and can change it per group.</small>
        </span>
        <Switch on={me.autoShare} label="Fill in my needs when I RSVP" onChange={(v) => run(() => updateProfile({ autoShare: v }), v ? 'Your needs will be filled in when you RSVP' : 'You’ll choose each time')} />
      </div>
      {state.features.sharePrefs ? (
        <div className={`pf-prefs ${me.autoShare ? '' : 'off'}`}>
          {PREF_ROWS.filter(([k]) => (k !== 'dislike' || state.features.wall) && (k !== 'other' || state.features.v9)).map(([k, label]) => (
            <label key={k} className="pf-pref">
              <span>{label}</span>
              <span className="pf-select">
                <select value={prefs[k]} onChange={(e) => setPref(k, e.target.value)} disabled={!me.autoShare} aria-label={`${label} when you RSVP`}>
                  <option value="always">Always share</option>
                  <option value="ask">Ask each time</option>
                </select>
                <Icon name="chevronRight" size={14} />
              </span>
            </label>
          ))}
          {!me.autoShare && <p className="muted small">Turn on “Fill in my needs” to set these. Right now nothing is switched on for you.</p>}
        </div>
      ) : (
        <p className="muted small">Per-category choices need a database update (supabase/migration-8.sql). Until then, filling in switches on allergies, diets and cross-contact, and leaves intolerances and dislikes off.</p>
      )}
      {upcoming.length > 0 && myNeeds.length > 0 && (
        <details className="pf-per-group">
          <summary>Per gathering</summary>
          <ul>
            {upcoming.map((g) => {
              const n = myNeeds.filter((x) => isShared(g, x.id)).length;
              return (
                <li key={g.id}>
                  <span><strong>{g.name}</strong><small>{n ? `Sharing ${n} of ${myNeeds.length}` : 'Nothing shared'}</small></span>
                  <a href={`#/g/${g.id}/share`} className="btn btn-outline btn-sm">Choose</a>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

// ── Saved places ──────────────────────────────────────────────
// ── Account ───────────────────────────────────────────────────
function AccountCard({ me, onToast }) {
  const [changing, setChanging] = useState(false);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    if (pw.length < 6) return setError('Use at least 6 characters.');
    setBusy(true);
    try {
      await changePassword(pw);
      onToast('Password changed');
      setChanging(false);
      setPw('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card pf-account">
      <h2>Account</h2>
      <p className="pf-email"><Icon name="message" size={18} /> <span>{me.email}</span>
        <button type="button" className="pf-link" onClick={() => setChanging((x) => !x)}>{changing ? 'Cancel' : 'Change password'}</button>
      </p>
      {changing && (
        <form onSubmit={save} className="pf-pw">
          <Field label="New password" htmlFor="pf-pw" error={error}>
            <input id="pf-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setError(''); }} />
          </Field>
          <button type="submit" className="btn btn-ink btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
        </form>
      )}
      <p className="muted small">You sign in with your email and password.</p>
      <button type="button" className="btn btn-outline btn-sm" onClick={async () => { await signOut(); go('/'); }}>Sign out</button>
    </section>
  );
}

// ── Edit profile (name, city, a line about you, foods you love) ──
function EditProfile({ me, onDone, onToast, run }) {
  const [v, setV] = useState({ name: me.name, city: me.city, bio: me.bio });
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (!v.name.trim()) return onToast('Your name can’t be empty.', 'error');
    setBusy(true);
    try {
      await updateProfile(v);
      onToast('Profile saved');
      onDone();
    } catch (err) {
      onToast(err.message, 'error');
      setBusy(false);
    }
  };
  return (
    <form className="card pf-editform" onSubmit={save}>
      <div className="row-2">
        <Field label="Name" htmlFor="p-name"><input id="p-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="City (optional)" htmlFor="p-city"><input id="p-city" value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} placeholder="Pittsburgh" /></Field>
      </div>
      <Field label="A line about how you eat (optional)" htmlFor="p-bio">
        <input id="p-bio" value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} placeholder="Loves spicy Thai, fresh pasta and anything with herbs." />
      </Field>
      <div className="field">
        <span className="label">Foods I love <span className="optional">(optional)</span></span>
        <ChipList items={me.likes} onChange={(likes) => run(() => updateProfile({ likes }))} placeholder="Add a food you love" />
      </div>
      <p className="muted small">People in your gatherings can see your name, city, this line and the foods you love. Food needs are only shown where you share them.</p>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn btn-coral" disabled={busy}><Icon name="check" /> Save</button>
      </div>
    </form>
  );
}

function ChipList({ items, onChange, placeholder }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const words = draft.split(',').map((w) => w.trim()).filter(Boolean).filter((w) => !items.includes(w));
    if (words.length) onChange([...items, ...words]);
    setDraft('');
  };
  return (
    <div className="tag-wrap chiplist">
      {items.map((it) => (
        <span key={it} className="chip">
          {it}
          <button type="button" className="ing-x" onClick={() => onChange(items.filter((x) => x !== it))} aria-label={`Remove ${it}`}><Icon name="x" size={12} /></button>
        </span>
      ))}
      <input
        className="chip-add"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        placeholder={`+ ${placeholder}`}
        aria-label={placeholder}
      />
    </div>
  );
}


// ── Data and privacy (P3.4 ethics fix: no more roach motel) ──
function DataPrivacyCard({ state, onToast }) {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const hosting = state.gatherings.filter((g) => g.isHost);
  const removeNeeds = async () => {
    if (!state.profileNeeds.length) return onToast('You have no saved needs.');
    if (!window.confirm(`Delete all ${state.profileNeeds.length} saved needs? They’re also removed from every gathering you shared them with.`)) return;
    try {
      await deleteAllSavedNeeds();
      onToast('All your saved needs were deleted');
    } catch (e) {
      onToast(e.message, 'error');
    }
  };
  const removeAccount = async () => {
    setBusy(true);
    try {
      await deleteMyAccount();
      // Start fresh: nothing of the deleted account stays in this tab.
      window.location.replace('#/');
      window.location.reload();
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };
  return (
    <section className="card pf-account pf-data">
      <h2>Data and privacy</h2>
      <p className="muted small">Your data stays yours. Take a copy, or delete it.</p>
      <div className="pf-data-row">
        <span><strong>Download my data</strong><small>Your profile, saved needs, what you share where, your dishes and posts, as a file.</small></span>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => { downloadMyData(); onToast('Downloaded clearplate-my-data.json'); }}>Download</button>
      </div>
      <div className="pf-data-row">
        <span><strong>Delete my saved needs</strong><small>Removes every need from your profile and from every gathering.</small></span>
        <button type="button" className="btn btn-outline btn-sm" onClick={removeNeeds}>Delete needs</button>
      </div>
      {state.features.v9 && (
        <div className="pf-data-row pf-danger">
          <span><strong>Delete my account</strong><small>Permanently removes your account, needs, dishes, votes and posts. This can’t be undone.</small></span>
          {!confirming && <button type="button" className="btn btn-outline btn-sm danger" onClick={() => setConfirming(true)}>Delete account</button>}
        </div>
      )}
      {confirming && (
        <div className="pf-delete-confirm">
          {hosting.length > 0 && (
            <p className="small warn-text">
              You host {hosting.length} {hosting.length === 1 ? 'gathering' : 'gatherings'} ({hosting.map((g) => g.name).join(', ')}). {hosting.length === 1 ? 'It' : 'They'} will be deleted for everyone.
            </p>
          )}
          <Field label="Type DELETE to confirm" htmlFor="pf-del">
            <input id="pf-del" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
          <span className="pf-delete-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setConfirming(false); setTyped(''); }}>Keep my account</button>
            <button type="button" className="btn btn-ink btn-sm" disabled={typed !== 'DELETE' || busy} onClick={removeAccount}>{busy ? 'Deleting…' : 'Delete forever'}</button>
          </span>
        </div>
      )}
    </section>
  );
}
