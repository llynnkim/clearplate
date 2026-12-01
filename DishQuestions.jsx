// Questions on a dish (beta, migration-11).
// A short thread on one dish: people in the gathering ask about ingredients or
// preparation, and the person bringing it answers.
//   • Visible to everyone in the gathering (the same people who see the dish),
//     and the form says so before anything is posted.
//   • Only what someone types is posted. Their dietary needs are never attached.
//   • The author or the host can delete a message. No editing.
import { useEffect, useRef, useState } from 'react';
import { Avatar, avatarTone, Icon } from './ui.jsx';
import { deleteDishMessage, dishThread, postDishMessage } from '../lib/store.js';
import { timeAgo } from '../lib/format.js';

export default function DishQuestions({ g, dish, onToast, autoFocus }) {
  const { messages, answerer, waiting } = dishThread(g, dish);
  const me = g.people.find((p) => p.isMe);
  const answering = me && answerer === me.id;
  const answererPerson = g.people.find((p) => p.id === answerer);
  const answererName = answererPerson ? answererPerson.name.split(' ')[0] : null;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);
  useEffect(() => {
    if (autoFocus) {
      ref.current?.scrollIntoView({ block: 'center' });
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [autoFocus]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await postDishMessage(g, dish.id, text);
      setText('');
      onToast(answering ? 'Reply posted' : 'Question posted');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (m) => {
    if (!window.confirm('Delete this message for everyone?')) return;
    try {
      await deleteDishMessage(m.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const roleOf = (pid) => {
    const p = g.people.find((x) => x.id === pid);
    if (!p) return null;
    if (pid === answerer) return dish.bringerId ? 'Bringing this' : 'Added this';
    if (p.isHost) return 'Host';
    return null;
  };

  const label = answering ? 'Reply to questions about this dish' : `Ask ${answererName || 'about this dish'}`;
  const placeholder = answering
    ? 'e.g. The pesto is store-bought, brand listed above'
    : 'e.g. What brand is the pesto? Is it cooked near nuts?';

  return (
    <section className="card dq" ref={ref} aria-labelledby={`dq-${dish.id}`}>
      <div className="dq-head">
        <h2 id={`dq-${dish.id}`}>Questions about this dish</h2>
        {waiting && <span className="gp-pill dq-waiting">Waiting for a reply</span>}
      </div>
      <p className="dq-who">
        <Icon name="users" size={16} />
        <span>
          <strong>Everyone in {g.name} can see these questions and replies,</strong> with your name. Your dietary needs aren’t attached:
          only what you type is posted.
        </span>
      </p>

      {messages.length === 0 && (
        <p className="muted dq-empty">
          {answering
            ? 'No questions yet.'
            : `No questions yet. Ask about labels, brands, how it’s made or cross-contact${answererName ? `, and ${answererName} can answer here` : ''}.`}
        </p>
      )}
      {messages.length > 0 && (
        <ol className="dq-list">
          {messages.map((m) => {
            const author = g.people.find((p) => p.id === m.authorId);
            const role = roleOf(m.authorId);
            const canDelete = author?.isMe || g.isHost;
            return (
              <li key={m.id} className={`dq-msg ${m.authorId === answerer ? 'dq-answer' : ''}`}>
                <Avatar name={author?.name || '?'} tone={author ? avatarTone(g, author.id) : 'mint'} size={32} />
                <div className="dq-text">
                  <p className="dq-meta">
                    <strong>{author ? (author.isMe ? 'You' : author.name.split(' ')[0]) : 'Former guest'}</strong>
                    {role && <span className="dq-role">{role}</span>}
                    <small>{timeAgo(m.at)}</small>
                  </p>
                  <p className="dq-body">{m.body}</p>
                </div>
                {canDelete && (
                  <button type="button" className="icon-btn sm" onClick={() => remove(m)} aria-label="Delete message"><Icon name="x" size={14} /></button>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!answerer && <p className="muted small">Nobody is bringing this dish yet, so there may be no one to answer.</p>}
      <form className="dq-form" onSubmit={send}>
        <label htmlFor={`dq-input-${dish.id}`} className="dq-label">{label}</label>
        <textarea
          id={`dq-input-${dish.id}`}
          ref={inputRef}
          rows={2}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
        />
        <div className="dq-form-foot">
          <span className="muted small">Visible to everyone in this gathering</span>
          <button type="submit" className="btn btn-ink btn-sm" disabled={busy || !text.trim()}>
            {busy ? 'Posting…' : answering ? 'Post reply' : 'Post question'}
          </button>
        </div>
      </form>
    </section>
  );
}
