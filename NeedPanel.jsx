import { useState } from 'react';
import { Field, Icon, Panel } from './ui.jsx';
import { COMMON_NEEDS, matchIngredient, NEED_KINDS, termsForNeed } from '../lib/matching.js';
import { deleteNeed, deleteProfileNeed, saveNeed, saveProfileNeed, setNeedShared, useStore } from '../lib/store.js';

/**
 * Add or edit a dietary need.
 *  mode="profile":   a saved need on your profile (private). `shareTo` = a gathering to share it with right away.
 *  mode="gathering": a need in gathering `g`. If it came from your profile (sourceId), edits update the saved
 *                    need everywhere, and "remove" stops sharing it here.
 */
export default function NeedPanel({ g, need, onClose, onToast, mode = 'gathering', shareTo, defaultKind = 'allergy' }) {
  const editing = Boolean(need);
  const fromProfile = mode === 'profile' || Boolean(need?.sourceId);
  const { features } = useStore();
  const [v, setV] = useState(() =>
    need ? { ...need, watchFor: [...(need.watchFor || [])] } : { label: '', kind: defaultKind, watchFor: [], note: '' }
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const addWords = (text) => {
    const words = text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    if (!words.length) return;
    setV((x) => ({ ...x, watchFor: [...x.watchFor, ...words] }));
    setDraft('');
  };

  const previewNeed = { ...v, watchFor: draft.trim() ? [...v.watchFor, draft.trim()] : v.watchFor };
  const { terms, builtIn } = termsForNeed(previewNeed);
  const hits = v.label.trim() || v.watchFor.length
    ? (g?.dishes || []).flatMap((d) =>
        d.ingredients.filter((i) => matchIngredient(i.name, previewNeed)).map((i) => ({ dish: d.name, ing: i.name, key: `${d.id}-${i.id}` }))
      )
    : [];

  const save = async () => {
    if (!v.label.trim()) {
      setError('What is the need? For example “Peanut”.');
      document.getElementById('need-label')?.focus();
      return;
    }
    setBusy(true);
    try {
      if (fromProfile) {
        const profileId = mode === 'profile' ? previewNeed.id : need.sourceId;
        const id = await saveProfileNeed({ ...previewNeed, id: profileId });
        if (!editing && shareTo) await setNeedShared(shareTo.id, { ...previewNeed, id }, true);
        onToast(
          editing
            ? 'Saved — updated everywhere you share it'
            : shareTo
              ? `Saved to your profile and shared with ${shareTo.name}`
              : `${previewNeed.label} added — choose where to share it`
        );
      } else {
        await saveNeed(g.id, previewNeed);
        onToast(editing ? 'Need updated — dishes rechecked' : 'Need shared — dishes rechecked');
      }
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      if (mode === 'profile') {
        await deleteProfileNeed(need.id);
        onToast('Removed from your profile and every gathering');
      } else if (need.sourceId) {
        await setNeedShared(g.id, { id: need.sourceId, label: need.label }, false);
        onToast(`Stopped sharing with ${g.name}`);
      } else {
        await deleteNeed(g.id, need.id);
        onToast('Need removed');
      }
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Panel
      title={editing ? 'Edit your need' : mode === 'profile' ? 'Add a dietary need' : 'Share a dietary need'}
      onClose={onClose}
      footer={
        <>
          {editing && <button type="button" className="btn btn-ghost danger" onClick={remove} disabled={busy}><Icon name="trash" size={16} /> {mode === 'gathering' && need?.sourceId ? 'Stop sharing here' : 'Remove'}</button>}
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-coral" onClick={save} disabled={busy}><Icon name="check" /> {busy ? 'Saving…' : mode === 'profile' && !shareTo ? 'Save need' : editing ? 'Save' : 'Share need'}</button>
        </>
      }
    >
      <div className="notice">
        <Icon name="lock" size={16} />
        {mode === 'profile' && !shareTo ? (
          <span>Saved needs are private. Nobody sees them until you share them with a gathering.</span>
        ) : fromProfile && editing ? (
          <span>This is saved on your profile. Changes update every gathering you share it with.</span>
        ) : (
          <span>Everyone in <strong>{(shareTo || g).name}</strong> can see what you share here. It’s also saved to your profile so you can reuse it. Change or stop sharing anytime.</span>
        )}
      </div>

      <Field label="Need" htmlFor="need-label" error={error}>
        <input id="need-label" autoFocus value={v.label} onChange={(e) => { setV({ ...v, label: e.target.value }); setError(''); }} placeholder="e.g. Peanut, Dairy, Vegetarian" />
      </Field>
      <div className="suggest" aria-label="Common needs">
        {COMMON_NEEDS.filter((c) => c.kind !== 'dislike' || features.wall).map((c) => (
          <button key={c.label} type="button" className="chip chip-sm" onClick={() => { setV({ ...v, label: c.label, kind: c.kind }); setError(''); }}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="field">
        <span className="label">Type</span>
        <div className="seg" role="radiogroup" aria-label="Type of need">
          {Object.entries(NEED_KINDS).filter(([k]) => (k !== 'dislike' || features.wall || v.kind === 'dislike') && (k !== 'other' || features.v9 || v.kind === 'other')).map(([k, meta]) => (
            <button key={k} type="button" role="radio" aria-checked={v.kind === k} className={`chip ${v.kind === k ? 'on' : ''}`} onClick={() => setV({ ...v, kind: k })}>
              {meta.label}
            </button>
          ))}
        </div>
        <p className="field-hint">{NEED_KINDS[v.kind].blurb}</p>
      </div>

      {v.kind === 'other' && (
        <label className="host-only-row">
          <input type="checkbox" checked={Boolean(v.hostOnly)} onChange={(e) => setV({ ...v, hostOnly: e.target.checked })} />
          <span>
            <strong>Only the host sees this</strong>
            <small>Keeps it off the group page. You and the host of each gathering you share it with can see it.</small>
          </span>
        </label>
      )}

      {v.kind !== 'other' && (
      <div className="field">
        <label htmlFor="watch-input">Also watch for (optional)</label>
        <div className="chip-input">
          {v.watchFor.map((w, i) => (
            <span key={`${w}-${i}`} className="ing editable">
              <span className="ing-toggle">{w}</span>
              <button type="button" className="ing-x" onClick={() => setV({ ...v, watchFor: v.watchFor.filter((_, j) => j !== i) })} aria-label={`Remove ${w}`}><Icon name="x" size={12} /></button>
            </span>
          ))}
          <div className="chip-input-row">
            <input
              id="watch-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addWords(draft); } }}
              placeholder={v.kind === 'crosscontact' ? 'e.g. fried, deep fried' : 'Other ingredient names'}
            />
            <button type="button" className="icon-btn" onClick={() => addWords(draft)} aria-label="Add word"><Icon name="plus" /></button>
          </div>
        </div>
      </div>
      )}

      <Field label={v.kind === 'other' ? 'Note for the host' : 'Note (optional)'} htmlFor="need-note">
        <input id="need-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder={v.kind === 'other' ? 'e.g. I’m celiac, so even crumbs matter' : 'e.g. Ask about fryer oil'} />
      </Field>

      <div className="check-box check-info" aria-live="polite">
        {v.kind === 'other' ? (
          <p className="small">“Something else” is shared as a note. ClearPlate doesn’t check dishes against it, so the host knows to ask you.</p>
        ) : v.kind === 'crosscontact' ? (
          <p className="small">
            Cross-contact is about preparation and shared equipment, which ingredient lists can’t show. It appears on
            group needs as a reminder to ask. {terms.length ? 'Dishes listing the words above will also be flagged.' : ''}
          </p>
        ) : (
          <p className="small">
            <strong>ClearPlate looks for these words in listed ingredients:</strong>{' '}
            {terms.length ? terms.join(', ') : '—'}
            {!builtIn && v.label.trim() && (
              <> <br />This need isn’t in the built-in list, so only these exact words are checked. Add other names above.</>
            )}
          </p>
        )}
        {hits.length > 0 && (
          <p className="small">
            <strong>Will flag:</strong> {hits.map((h) => `${h.dish} (${h.ing})`).join(', ')}
          </p>
        )}
        <p className="small muted-dark">A word list can miss things. It can’t see hidden ingredients, brands or prep.</p>
      </div>
    </Panel>
  );
}
