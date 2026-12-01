import { Photo } from '../components/ui.jsx';
import { coverFor } from '../lib/photos.js';
// Guest flow from an invite link — v2 (Figma "Mobile · 1–4").
//   #/join/<code>
//   1. Invite: what the gathering is → "I'm going" / "Can't go"
//   2. Account: name, email, password (free Supabase email sign-in; skipped if signed in)
//   3. Share needs: choose which saved needs this gathering can see
//   4. Pick a dish: claim an open spot or an unclaimed dish (potluck only)
// Progress is kept in sessionStorage so a refresh (or a confirm-email round trip)
// picks up where the guest left off.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Icon, Logo, NeedTag } from '../components/ui.jsx';
import NeedPanel from '../components/NeedPanel.jsx';
import DishStatus, { kindWord } from '../components/DishStatus.jsx';
import { checkDish } from '../lib/matching.js';
import { planning } from '../lib/summary.js';
import { CATEGORIES, firstName, formatDate, formatTime } from '../lib/format.js';
import { claimDish, prefillsOn, getInvite, isShared, joinGathering, personName, setNeedShared, setRsvp, signIn, signUp } from '../lib/store.js';
import { go } from '../lib/router.js';

const TONES = ['coral', 'yellow', 'sage', 'ink', 'mint'];
const LAST_EMAIL = 'clearplate:lastEmail';
const flowKey = (code) => `clearplate:join:${code}`;
const readFlow = (code) => {
  try {
    return JSON.parse(sessionStorage.getItem(flowKey(code)) || 'null');
  } catch {
    return null;
  }
};
const writeFlow = (code, value) => {
  try {
    if (value) sessionStorage.setItem(flowKey(code), JSON.stringify(value));
    else sessionStorage.removeItem(flowKey(code));
  } catch {
    /* private mode: the flow still works, it just won't survive a refresh */
  }
};

export default function Join({ code, state, onToast }) {
  const signedIn = Boolean(state.session);
  const [invite, setInvite] = useState(undefined); // undefined = loading, null = not found
  const [loadError, setLoadError] = useState('');
  const [flow, setFlowState] = useState(() => readFlow(code)); // { rsvp, step, gid, returning }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const setFlow = (next) => {
    setFlowState(next);
    writeFlow(code, next);
  };

  useEffect(() => {
    let live = true;
    getInvite(code)
      .then((i) => live && setInvite(i))
      .catch((e) => live && (setLoadError(e.message), setInvite(null)));
    return () => {
      live = false;
    };
  }, [code, signedIn]);

  // Already in it (and not in the middle of this flow) → go straight there.
  useEffect(() => {
    if (signedIn && invite?.alreadyMember && !flow) go(`/g/${invite.gatheringId}`);
  }, [signedIn, invite, flow]);

  // Join, save the reply, then on to sharing needs (or straight to the gathering).
  const inFlight = useRef(false);
  const finishJoin = async (rsvp, extra = {}) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const gid = await joinGathering(code);
      if (state.features.rsvp) await setRsvp(gid, rsvp);
      if (rsvp === 'not_going') {
        setFlow(null);
        onToast(`Thanks. ${invite?.hostName || 'The host'} will see you can’t make it.`);
        go(`/g/${gid}`);
        return;
      }
      setFlow({ ...flow, ...extra, rsvp, gid, step: 'needs' });
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  // Came back signed in partway through (refresh, or after confirming an email).
  useEffect(() => {
    if (signedIn && flow?.step === 'account' && invite) finishJoin(flow.rsvp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, flow?.step, invite]);

  const reply = (rsvp) => {
    if (signedIn) finishJoin(rsvp);
    else setFlow({ rsvp, step: 'account' });
  };

  const done = (path, message) => {
    setFlow(null);
    if (message) onToast(message);
    go(path);
  };

  const step = flow?.step || 'invite';
  const g = flow?.gid ? state.gatherings.find((x) => x.id === flow.gid) : null;
  const potluck = (g?.kind || invite?.kind || 'potluck') !== 'eatout';

  if (invite === undefined) return <Shell><p className="muted gj-pad">Loading invite…</p></Shell>;
  if (invite === null) {
    return (
      <Shell>
        <div className="gj-body">
          <h1 className="gj-title">This invite link doesn’t work</h1>
          <p className="gj-sub">{loadError || 'It may be mistyped, or the gathering was deleted. Ask the host to send it again.'}</p>
        </div>
        <div className="gj-bar"><a href="#/" className="btn btn-coral btn-block">Go to ClearPlate</a></div>
      </Shell>
    );
  }

  if (step === 'account' && !signedIn) {
    return (
      <Shell dots={potluck ? 3 : 2} at={0}>
        <AccountStep
          invite={invite}
          rsvp={flow.rsvp}
          onBack={() => setFlow(null)}
          onReturning={() => setFlow({ ...flow, returning: true })}
          joining={busy}
          joinError={error}
        />
      </Shell>
    );
  }

  if ((step === 'needs' || step === 'dish') && signedIn) {
    if (!g) {
      return <Shell dots={potluck ? 3 : 2} at={step === 'needs' ? 1 : 2}><p className="muted gj-pad">{state.loading ? 'Loading…' : 'Opening the gathering…'}</p></Shell>;
    }
    if (step === 'needs') {
      return (
        <Shell dots={potluck ? 3 : 2} at={1}>
          <NeedsStep
            key={g.id}
            g={g}
            state={state}
            returning={flow.returning}
            onToast={onToast}
            onDone={() => (potluck ? setFlow({ ...flow, step: 'dish' }) : done(`/g/${g.id}`, 'You’re in!'))}
          />
        </Shell>
      );
    }
    return (
      <Shell dots={3} at={2}>
        <DishStep g={g} me={state.me} onToast={onToast} done={done} />
      </Shell>
    );
  }

  return (
    <Shell>
      <InviteStep invite={invite} signedIn={signedIn} me={state.me} onReply={reply} busy={busy} error={error} maybeOn={state.features.v9} />
    </Shell>
  );
}

// ── Layout: logo, step dots, content, sticky bottom bar ───────
function Shell({ children, dots = 0, at = 0 }) {
  return (
    <div className="gj">
      <header className="gj-head">
        <a href="#/" aria-label="ClearPlate home"><Logo /></a>
        {dots > 0 && (
          <span className="gj-steps">
            {/* P3.4 (WCAG 1.4.1): progress in words, not only coloured dots */}
            <span className="gj-step-text">Step {at + 1} of {dots}</span>
            <span className="gj-dots" aria-hidden="true">
              {Array.from({ length: dots }, (_, i) => <span key={i} className={i === at ? 'on' : i < at ? 'done' : ''} />)}
            </span>
          </span>
        )}
      </header>
      {children}
    </div>
  );
}

// ── 1. Invite ─────────────────────────────────────────────────
function goingText(names, count) {
  if (!count) return 'Nobody has replied yet';
  if (count === 1) return names[0];
  if (count === 2 && names.length >= 2) return `${names[0]} and ${names[1]}`;
  const others = count - 2;
  return `${names[0]}, ${names[1]} and ${others} ${others === 1 ? 'other' : 'others'}`;
}

function InviteStep({ invite, signedIn, me, onReply, busy, error, maybeOn }) {
  const [showNames, setShowNames] = useState(false);
  const host = invite.hostName || 'A friend';
  const eatout = invite.kind === 'eatout';
  return (
    <>
      <div className="gj-body">
        <Photo photo={coverFor(invite.name)} className="gj-cover" />
        <h1 className="gj-title gj-title-lg">{invite.name}</h1>
        <p className="gj-line"><Avatar name={host} tone="coral" size={24} /> {firstName(host)} invited you</p>
        <p className="gj-line"><Icon name="calendar" size={18} /> {formatDate(invite.date)} · {formatTime(invite.time)}</p>
        <p className="gj-line muted"><Icon name="pin" size={18} /> Address shown after you reply</p>
        {invite.description && <p className="gj-desc">“{invite.description}”</p>}

        {invite.detailed ? (
          <button type="button" className="gj-people" onClick={() => setShowNames((x) => !x)} aria-expanded={showNames} disabled={!invite.goingCount}>
            {invite.goingNames.length > 0 && (
              <span className="avatar-stack">
                {invite.goingNames.map((n, i) => <Avatar key={i} name={n} tone={TONES[i % TONES.length]} size={34} />)}
              </span>
            )}
            <span className="gj-people-text">
              <strong>{goingText(invite.goingNames, invite.goingCount)}</strong>
              <small>
                {invite.goingCount} going
                {!eatout && ` · ${invite.openSpots} ${invite.openSpots === 1 ? 'dish' : 'dishes'} open`}
              </small>
              {showNames && <small className="gj-names">Going: {invite.goingNames.join(', ')}{invite.goingCount > invite.goingNames.length ? ` and ${invite.goingCount - invite.goingNames.length} more` : ''}</small>}
            </span>
            {invite.goingCount > 0 && <Icon name="chevronRight" size={18} className={showNames ? 'gj-chev open' : 'gj-chev'} />}
          </button>
        ) : (
          <p className="gj-people static">
            <span className="gj-people-text">
              <strong>Hosted by {host}</strong>
              <small>{invite.memberCount} {invite.memberCount === 1 ? 'person' : 'people'} so far</small>
            </span>
          </p>
        )}

        <p className={`gj-kind ${eatout ? 'eatout' : ''}`}>
          <Icon name={eatout ? 'store' : 'utensils'} size={18} />
          {eatout ? 'Eating out. The group picks a place together after replying.' : 'Potluck. You can pick a dish after you reply.'}
        </p>
        {error && <p className="field-error" role="alert">{error}</p>}
      </div>
      <div className="gj-bar">
        <div className={`gj-bar-row ${maybeOn ? 'three' : ''}`}>
          <button type="button" className="btn btn-coral" onClick={() => onReply('going')} disabled={busy}>{busy ? 'Joining…' : 'I’m going'}</button>
          {maybeOn && <button type="button" className="btn btn-outline" onClick={() => onReply('maybe')} disabled={busy}>Not sure yet</button>}
          <button type="button" className="btn btn-outline" onClick={() => onReply('not_going')} disabled={busy}>Can’t go</button>
        </div>
        <p className="gj-bar-note">{signedIn ? `Replying as ${me.name || me.email}.` : 'Next: confirm with your email and a password. No app to install.'}</p>
      </div>
    </>
  );
}

// ── 2. Account ────────────────────────────────────────────────
function AccountStep({ invite, rsvp, onBack, onReturning, joining, joinError }) {
  const remembered = (() => {
    try {
      return localStorage.getItem(LAST_EMAIL) || '';
    } catch {
      return '';
    }
  })();
  const [mode, setMode] = useState(remembered ? 'signin' : 'signup');
  const [v, setV] = useState({ name: '', email: remembered, password: '' });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  const signup = mode === 'signup';
  const going = rsvp === 'going';
  const host = firstName(invite.hostName) || 'The host';

  const set = (key) => (e) => {
    setV((x) => ({ ...x, [key]: e.target.value }));
    setErrors((x) => ({ ...x, [key]: undefined, form: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const err = {};
    if (signup && !v.name.trim()) err.name = 'Add your name so the group knows who’s coming.';
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) err.email = 'Enter an email like name@example.com.';
    if (v.password.length < 6) err.password = signup ? 'Use at least 6 characters.' : 'Enter your password.';
    setErrors(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    const email = v.email.trim().toLowerCase();
    try {
      if (signup) {
        try {
          const { needsConfirmation } = await signUp({ name: v.name, email, password: v.password });
          if (needsConfirmation) {
            setConfirmSent(true);
            setBusy(false);
            return;
          }
        } catch (e2) {
          if (!/already an account/i.test(e2.message)) throw e2;
          // The email already has an account: try the password they typed.
          try {
            onReturning();
            await signIn({ email, password: v.password });
          } catch {
            setMode('signin');
            setErrors({ password: 'There’s already an account with this email. Enter its password to continue.' });
            setBusy(false);
            return;
          }
        }
      } else {
        onReturning();
        await signIn({ email, password: v.password });
      }
      try {
        localStorage.setItem(LAST_EMAIL, email);
      } catch {
        /* ignore */
      }
      // Signing in moves the flow on by itself (see the effect in Join).
    } catch (e2) {
      setErrors({ form: e2.message, switchTo: !signup && /don’t match/.test(e2.message) ? 'signup' : null });
      setBusy(false);
    }
  };

  if (confirmSent) {
    return (
      <div className="gj-body">
        <h1 className="gj-title">Check your email</h1>
        <p className="gj-sub">We sent a confirmation link to {v.email}. Open it on this phone, and you’ll come back here to finish replying.</p>
      </div>
    );
  }

  return (
    <form className="gj-form" onSubmit={submit} noValidate>
      <div className="gj-body">
        <button type="button" className="gj-back" onClick={onBack}><Icon name="chevronLeft" size={16} /> Back to invite</button>
        <h1 className="gj-title">{going ? 'Great, you’re going' : rsvp === 'maybe' ? 'Got it, not sure yet' : `Let ${host} know`}</h1>
        <p className="gj-sub">
          {signup ? 'Just your name, email and a password. It’s free.' : 'Sign in with your ClearPlate account.'}
          {!going && ` We’ll tell ${host} you can’t make it.`}
        </p>

        <fieldset className="plain-fieldset" disabled={busy || joining}>
          {signup && (
            <div className={`field ${errors.name ? 'has-error' : ''}`}>
              <label htmlFor="gj-name">Your name</label>
              <input id="gj-name" autoComplete="name" value={v.name} onChange={set('name')} placeholder="Dana Wu" />
              {errors.name && <p className="field-error">{errors.name}</p>}
            </div>
          )}
          <div className={`field ${errors.email ? 'has-error' : ''}`}>
            <label htmlFor="gj-email">Email</label>
            <input id="gj-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={v.email} onChange={set('email')} placeholder="dana@example.com" />
            {errors.email && <p className="field-error">{errors.email}</p>}
          </div>
          <div className={`field ${errors.password ? 'has-error' : ''}`}>
            <label htmlFor="gj-password">{signup ? 'Create a password' : 'Password'}</label>
            <div className="si-pw">
              <input id="gj-password" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} value={v.password} onChange={set('password')} placeholder={signup ? 'At least 6 characters' : ''} />
              <button type="button" className="si-eye" onClick={() => setShow((x) => !x)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}><Icon name="eye" size={18} /></button>
            </div>
            {errors.password && <p className="field-error">{errors.password}</p>}
          </div>
        </fieldset>

        {(errors.form || joinError) && (
          <p className="field-error" role="alert">
            {errors.form || joinError}{' '}
            {errors.switchTo && <button type="button" className="si-link" onClick={() => { setMode('signup'); setErrors({}); }}>Create an account instead</button>}
          </p>
        )}
        <button type="button" className="gj-switch" onClick={() => { setMode(signup ? 'signin' : 'signup'); setErrors({}); }}>
          {signup ? 'I already have an account' : 'New here? Create an account'}
        </button>
      </div>
      <div className="gj-bar">
        <button type="submit" className="btn btn-coral btn-block" disabled={busy || joining}>{busy || joining ? 'One moment…' : 'Continue'}</button>
        <p className="gj-bar-note">Only people in this gathering see your name and reply.</p>
      </div>
    </form>
  );
}

// ── 3. Share needs ────────────────────────────────────────────
const ADD_KINDS = [
  ['allergy', 'Allergy'],
  ['intolerance', 'Intolerance'],
  ['preference', 'Diet'],
  ['dislike', 'Dislike'],
  ['other', 'Something else'],
];

function shownAs(kind) {
  if (kind === 'dislike') return 'Shown as a dislike, never a warning';
  if (kind === 'crosscontact') return 'Shown as a cross-contact note';
  if (kind === 'other') return 'Shown as a note';
  return `Shown to the group as ${kind === 'allergy' || kind === 'intolerance' ? 'an' : 'a'} ${kindWord(kind)}`;
}

function NeedsStep({ g, state, returning, onToast, onDone }) {
  // Allergies first, so the high-stakes needs are asked about first.
  const KIND_ORDER = ['allergy', 'intolerance', 'preference', 'crosscontact', 'other', 'dislike'];
  const needs = [...state.profileNeeds].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  const meId = g.people.find((p) => p.isMe)?.id;
  const sharedAny = g.needs.some((x) => x.personId === meId);
  // Start from what's already shared here; otherwise suggest sharing everything except dislikes.
  const [initialIds] = useState(() => new Set(needs.map((n) => n.id)));
  const [sel, setSel] = useState(() =>
    Object.fromEntries(needs.map((n) => [n.id, isShared(g, n.id) || (!sharedAny && prefillsOn(state.me, n))]))
  );
  const [adding, setAdding] = useState(null); // kind
  const [busy, setBusy] = useState(false);
  const isOn = (n) => (n.id in sel ? sel[n.id] : !initialIds.has(n.id)); // newly added → on
  const onCount = needs.filter(isOn).length;
  const kinds = ADD_KINDS.filter(([k]) => (k !== 'dislike' || state.features.wall) && (k !== 'other' || state.features.v9));
  const name = firstName(state.me.name);

  const submit = async () => {
    setBusy(true);
    try {
      for (const n of needs) {
        const want = isOn(n);
        if (want !== isShared(g, n.id)) await setNeedShared(g.id, n, want);
      }
      onDone();
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <div className="gj-body">
        <h1 className="gj-title">Share your food needs</h1>
        <p className="gj-sub">
          {needs.length
            ? state.me.autoShare
              ? 'Filled in from your saved needs. Turn off anything you want to keep private.'
              : 'Your saved needs are below. Turn on what you want this group to see.'
            : 'Nothing saved yet. Add a need below, or continue if you have none.'}
        </p>
        {returning && (
          <p className="gj-welcome"><Icon name="check" size={18} /> <span><strong>Welcome back{name ? `, ${name}` : ''}</strong>{needs.length > 0 && <small>We found the needs you saved before.</small>}</span></p>
        )}

        {needs.length > 0 && (
          <div className="card gj-needs">
            {needs.map((n) => {
              const on = isOn(n);
              return (
                <label key={n.id} className="gj-need">
                  <span className="gj-need-text">
                    <NeedTag v2 kind={n.kind} hostOnly={n.hostOnly} label={<>{n.label} <span className="kind-word">{kindWord(n.kind)}</span></>} />
                    <small>{on ? (n.hostOnly ? 'Shown to the host only' : shownAs(n.kind)) : 'Kept private'}</small>
                  </span>
                  <span className={`switch ${on ? 'on' : ''}`} aria-hidden="true"><span /></span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    role="switch"
                    checked={on}
                    onChange={(e) => setSel((x) => ({ ...x, [n.id]: e.target.checked }))}
                    aria-label={`Share ${n.label} with ${g.name}`}
                  />
                </label>
              );
            })}
          </div>
        )}

        <p className="gj-add-title">{needs.length ? 'Add something else' : 'Add a need'}</p>
        <div className="gj-add">
          {kinds.map(([k, label]) => (
            <button key={k} type="button" className={`need-v2 nv2-${k}`} onClick={() => setAdding(k)}>
              <NeedTagIcon kind={k} /> {label}
            </button>
          ))}
        </div>
        <p className="gj-help">
          {state.features.wall ? 'Dislikes are for foods you skip by choice. They never show as warnings. ' : ''}
          New needs are saved to your profile so you can reuse them.
        </p>
      </div>
      <div className="gj-bar">
        <button type="button" className="btn btn-coral btn-block" onClick={submit} disabled={busy}>
          {busy ? 'Saving…' : onCount ? 'Share with this group' : 'Continue without sharing'}
        </button>
        <p className="gj-bar-note">Only people in this gathering see what you share.</p>
      </div>
      {adding && (
        <NeedPanel key={adding} mode="profile" g={g} defaultKind={adding} onClose={() => setAdding(null)} onToast={onToast} />
      )}
    </>
  );
}

function NeedTagIcon({ kind }) {
  const icon = { allergy: 'alert', intolerance: 'waves', preference: 'leaf', dislike: 'minusCircle', other: 'message' }[kind];
  return <Icon name={icon} size={14} stroke={2} />;
}

// ── 4. Pick a dish ────────────────────────────────────────────
function DishStep({ g, me, onToast, done }) {
  const plan = planning(g);
  const openRows = plan.rows.filter((r) => r.open > 0);
  const unclaimed = g.dishes.filter((d) => !d.bringerId);
  // Every spot taken → still let them bring something extra.
  const spotRows = openRows.length ? openRows : plan.rows;
  const options = [
    ...unclaimed.map((d) => ({ key: `dish:${d.id}`, dish: d })),
    ...spotRows.map((r) => ({ key: `cat:${r.key}`, row: r })),
  ];
  const [pick, setPick] = useState(options[0]?.key || null);
  const [busy, setBusy] = useState(false);
  const chosen = options.find((o) => o.key === pick);
  const category = chosen?.row?.key || chosen?.dish?.category;
  const catMeta = CATEGORIES.find((c) => c.key === category);
  const coming = useMemo(() => g.dishes.filter((d) => d.category === category && d.bringerId), [g.dishes, category]);
  const hasNeeds = g.needs.length > 0;
  const name = firstName(me.name);

  const claim = async () => {
    if (!chosen) return;
    if (chosen.row) {
      // Name the dish and list its ingredients on the Add a dish page.
      done(`/g/${g.id}/dish/new/${chosen.row.key}`);
      return;
    }
    setBusy(true);
    try {
      await claimDish(g.id, chosen.dish);
      done(`/g/${g.id}`, `You’re bringing ${chosen.dish.name}`);
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };

  const spotsText = plan.open
    ? `Want to bring something? ${plan.open === 1 ? 'One spot is' : `${numberWord(plan.open)} spots are`} open.`
    : 'Every spot is claimed. You can still bring something extra.';

  return (
    <>
      <div className="gj-body">
        <h1 className="gj-title">You’re in{name ? `, ${name}` : ''}</h1>
        <p className="gj-sub">{spotsText}</p>
        <div className="gj-options" role="radiogroup" aria-label="What you’ll bring">
          {options.map((o) => {
            const on = o.key === pick;
            const title = o.dish ? o.dish.name : openRows.length ? o.row.label : `An extra ${o.row.label.toLowerCase()}`;
            const sub = o.dish
              ? `Unclaimed ${CATEGORIES.find((c) => c.key === o.dish.category)?.label.toLowerCase()} · added by ${personName(g, o.dish.createdBy)}`
              : o.row.have === 0
                ? 'Nobody has claimed one yet'
                : `${o.row.have} of ${o.row.want} claimed`;
            return (
              <button key={o.key} type="button" role="radio" aria-checked={on} className={`gj-option ${on ? 'on' : ''}`} onClick={() => setPick(o.key)}>
                <span className="gj-option-icon"><Icon name="basket" size={20} /></span>
                <span className="gj-option-text">
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </span>
                <span className={`radio ${on ? 'on' : ''}`} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {coming.length > 0 && (
          <>
            <p className="gj-add-title">{catMeta?.plural} already coming</p>
            <div className="gj-coming">
              {coming.map((d) => (
                <div key={d.id} className="gj-coming-row">
                  <span className="photo-ph gj-coming-ph" aria-hidden="true"><Icon name="camera" size={16} /></span>
                  <span className="gj-option-text">
                    <strong>{d.name}</strong>
                    <small>{personName(g, d.bringerId)}</small>
                  </span>
                  <DishStatus check={checkDish(d, g.needs)} hasNeeds={hasNeeds} />
                </div>
              ))}
            </div>
          </>
        )}
        {hasNeeds && (
          <p className="gj-help">
            Your dish is checked against what the group shared:{' '}
            {[...new Set(g.needs.filter((n) => n.kind !== 'dislike').map((n) => n.label))].join(', ') || 'nothing yet'}.
            {' '}Only the ingredients you type in are checked: not labels, hidden ingredients, prep or cross-contact.
          </p>
        )}
      </div>
      <div className="gj-bar">
        <button type="button" className="btn btn-coral btn-block" onClick={claim} disabled={!chosen || busy}>
          {busy ? 'Claiming…' : chosen?.dish ? `Bring ${chosen.dish.name}` : `Claim ${catMeta?.label.toLowerCase() || 'a dish'}`}
        </button>
        <button type="button" className="gj-skip" onClick={() => done(`/g/${g.id}`, 'You’re in! You can pick a dish any time.')}>Skip for now</button>
      </div>
    </>
  );
}

const numberWord = (n) => ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n);
