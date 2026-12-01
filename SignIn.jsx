// Sign in or join — v2 (Figma "Sign in · phone and code"), adapted for email + password.
//
// Same two-step layout as the design: Step 1 asks for your email, Step 2 for your
// password. New people create an account in Step 2 instead. Texting a code (SMS)
// isn't used: it needs a paid SMS provider. See README → Future features.
import { useEffect, useRef, useState } from 'react';
import { Field, Icon, Logo } from '../components/ui.jsx';
import { signIn, signUp, updateProfile } from '../lib/store.js';

// Remember the last email used on this device, as a convenience only.
const LAST_EMAIL = 'clearplate:lastEmail';
const readLast = () => {
  try {
    return localStorage.getItem(LAST_EMAIL) || '';
  } catch {
    return '';
  }
};
const writeLast = (email) => {
  try {
    localStorage.setItem(LAST_EMAIL, email);
  } catch {
    /* private browsing: fine to skip */
  }
};

const looksLikeEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export default function SignIn() {
  return (
    <div className="si-page">
      <header className="si-nav">
        <a href="#/" aria-label="ClearPlate home"><Logo /></a>
        <a href="#/" className="si-back">Back to home</a>
      </header>
      <SignInPanel />
    </div>
  );
}

/** The sign-in cards. `compact` stacks them (used on invite pages). */
export function SignInPanel({ compact, intro }) {
  const last = readLast();
  const [email, setEmail] = useState(last);
  const [confirmed, setConfirmed] = useState(''); // the email Step 2 is for
  // Returning on this device → sign in; otherwise default to creating an account.
  const [mode, setMode] = useState(last ? 'signin' : 'signup');
  const [error1, setError1] = useState('');
  const step2 = Boolean(confirmed);
  const emailRef = useRef(null);
  const wasStep2 = useRef(false);
  // Going back from Step 2 puts the cursor in the email box.
  useEffect(() => {
    if (wasStep2.current && !step2) emailRef.current?.focus();
    wasStep2.current = step2;
  }, [step2]);

  const next = (e) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!looksLikeEmail(clean)) return setError1('Enter an email like you@example.com.');
    setEmail(clean);
    setConfirmed(clean);
    setMode(clean === last ? 'signin' : 'signup');
  };

  return (
    <section className={`si-main ${compact ? 'compact' : ''}`}>
      {!compact && (
        <div className="si-head">
          <h1>Sign in or join</h1>
          <p>Use your email and a password. Same account on every device.</p>
        </div>
      )}
      {intro}

      <div className={`si-cards ${compact ? 'stack' : ''}`}>
        <form className={`card si-card ${step2 ? 'done' : ''}`} onSubmit={next} noValidate>
          <p className="si-step">Step 1 of 2</p>
          <h2>What’s your email?</h2>
          <Field label="Email" htmlFor="si-email" error={error1}>
            <input
              id="si-email"
              ref={emailRef}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus={!compact && !last}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError1('');
                if (confirmed) setConfirmed('');
              }}
            />
          </Field>
          <button type="submit" className="btn btn-coral btn-block" disabled={step2 && email.trim().toLowerCase() === confirmed}>
            {step2 && email.trim().toLowerCase() === confirmed ? 'Email added' : 'Continue'}
          </button>
          <p className="si-fine">We only use your email to sign you in. Other guests never see it.</p>
        </form>

        <StepTwo key={`${confirmed}-${mode}`} email={confirmed} mode={mode} setMode={setMode} onBack={() => setConfirmed('')} />
      </div>

      <p className="si-note">
        <Icon name="lock" size={16} />
        Prototype: password reset isn’t available yet, so choose a password you’ll remember.
      </p>
    </section>
  );
}

function StepTwo({ email, mode, setMode, onBack }) {
  const ready = Boolean(email);
  const signup = mode === 'signup';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { text, switchTo? }
  const [confirmSent, setConfirmSent] = useState(false);
  const pwRef = useRef(null);
  const nameRef = useRef(null);

  // Move straight to the next field once Step 2 opens.
  useEffect(() => {
    if (ready) (signup ? nameRef : pwRef).current?.focus();
  }, [ready, signup]);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    if (signup && !name.trim()) return setError({ text: 'Add your name so friends know who you are.' });
    if (password.length < 6) return setError({ text: signup ? 'Use at least 6 characters.' : 'Enter your password.' });
    setBusy(true);
    setError(null);
    try {
      if (signup) {
        // New accounts go to Profile setup first (Stage 1 of the Figma flow).
        try {
          sessionStorage.setItem('cp-welcome', '1');
        } catch {
          /* ignore */
        }
        const { needsConfirmation } = await signUp({ name, email, password });
        writeLast(email);
        if (needsConfirmation) setConfirmSent(true);
      } else {
        await signIn({ email, password });
        writeLast(email);
      }
    } catch (err) {
      try {
        sessionStorage.removeItem('cp-welcome');
      } catch {
        /* ignore */
      }
      const msg = err.message || '';
      if (signup && /already/i.test(msg)) {
        setError({ text: 'There’s already an account with this email.', switchTo: 'signin' });
      } else if (!signup && /don’t match/i.test(msg)) {
        setError({ text: 'Wrong password, or there’s no account with this email yet.', switchTo: 'signup' });
      } else {
        setError({ text: msg });
      }
      setBusy(false);
    }
  };

  if (confirmSent) {
    return (
      <div className="card si-card">
        <p className="si-step">Step 2 of 2</p>
        <h2>Check your email</h2>
        <p className="si-sent">We sent a confirmation link to <strong>{email}</strong>. Open it on this device to finish.</p>
      </div>
    );
  }

  return (
    <form className={`card si-card ${ready ? '' : 'waiting'}`} onSubmit={submit} noValidate aria-disabled={!ready}>
      <p className="si-step">Step 2 of 2</p>
      <h2>{signup ? 'Create your account' : 'Enter your password'}</h2>
      <p className="si-sent">
        {ready ? (signup ? <>New to ClearPlate as <strong>{email}</strong>.</> : <>Signing in as <strong>{email}</strong>.</>) : 'Add your email first.'}
      </p>

      <fieldset className="plain-fieldset" disabled={!ready || busy}>
        {signup && (
          <Field label="Your name" htmlFor="si-name" hint="Shown to people in gatherings you join.">
            <input id="si-name" ref={nameRef} autoComplete="name" placeholder="e.g. Lynn Park" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} />
          </Field>
        )}
        <div className="field">
          <label htmlFor="si-password">{signup ? 'Choose a password' : 'Password'}</label>
          <div className="si-pw">
            <input
              id="si-password"
              ref={pwRef}
              type={show ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
            />
            <button type="button" className="si-eye" onClick={() => setShow((x) => !x)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
              <Icon name="eye" size={18} />
            </button>
          </div>
          {signup && <p className="field-hint">At least 6 characters.</p>}
        </div>
      </fieldset>

      {error && (
        <p className="field-error" role="alert">
          {error.text}{' '}
          {error.switchTo && (
            <button type="button" className="si-link" onClick={() => setMode(error.switchTo)}>
              {error.switchTo === 'signin' ? 'Sign in instead' : 'Create an account instead'}
            </button>
          )}
        </p>
      )}

      <button type="submit" className="btn btn-coral btn-block" disabled={!ready || busy}>
        {busy ? 'One moment…' : signup ? 'Create account' : 'Sign in'}
      </button>

      <div className="si-row">
        {ready ? (
          <button type="button" className="si-link-muted" onClick={() => setMode(signup ? 'signin' : 'signup')}>
            {signup ? 'I already have an account' : 'New here? Create an account'}
          </button>
        ) : (
          <span />
        )}
        {ready && (
          <button type="button" className="si-link" onClick={onBack}>
            Use a different email
          </button>
        )}
      </div>
    </form>
  );
}

// ── Safety net: an account without a name (e.g. created elsewhere) ──
export function NameStep({ onToast }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Add your name so friends know who you are.');
    setBusy(true);
    try {
      await updateProfile({ name });
      onToast?.(`Welcome, ${name.trim().split(/\s+/)[0]}!`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <div className="si-page">
      <header className="si-nav"><Logo /></header>
      <section className="si-main">
        <div className="si-head">
          <h1>What should friends call you?</h1>
          <p>This is shown to people in gatherings you join.</p>
        </div>
        <form className="card si-card si-single" onSubmit={save} noValidate>
          <Field label="Your name" htmlFor="ns-name" error={error}>
            <input id="ns-name" autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(''); }} autoComplete="name" placeholder="e.g. Lynn Park" />
          </Field>
          <button type="submit" className="btn btn-coral btn-block" disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
        </form>
      </section>
    </div>
  );
}
