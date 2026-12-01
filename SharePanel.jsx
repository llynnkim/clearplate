import { useState } from 'react';
import { Icon, NeedTag, Panel, Switch } from './ui.jsx';
import { NEED_KINDS } from '../lib/matching.js';
import { isShared, setNeedShared } from '../lib/store.js';

/** In a gathering: choose which of your saved needs this gathering can see. */
export default function SharePanel({ g, state, onClose, onToast, onAddNew }) {
  const [busyId, setBusyId] = useState(null);
  const needs = state.profileNeeds;

  const toggle = async (n, on) => {
    setBusyId(n.id);
    try {
      await setNeedShared(g.id, n, on);
      onToast(on ? `Shared ${n.label} with ${g.name}` : `Stopped sharing ${n.label}`);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Panel
      title="What you share here"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onAddNew}><Icon name="plus" size={16} /> Add a new need</button>
          <button type="button" className="btn btn-ink" onClick={onClose}>Done</button>
        </>
      }
    >
      <div className="notice">
        <Icon name="lock" size={16} />
        <span>
          Everyone in <strong>{g.name}</strong> ({g.people.length} {g.people.length === 1 ? 'person' : 'people'}) can see
          what you turn on. Your other saved needs stay private.
        </span>
      </div>
      {needs.length === 0 ? (
        <p className="muted">You haven’t saved any needs yet. Add one — it’s saved to your profile so you can reuse it in other gatherings.</p>
      ) : (
        Object.entries(NEED_KINDS).map(([kind, meta]) => {
          const list = needs.filter((n) => n.kind === kind);
          if (!list.length) return null;
          return (
            <div key={kind} className="share-group">
              <p className="eyebrow">{meta.group}</p>
              {list.map((n) => {
                const on = isShared(g, n.id);
                return (
                  <div key={n.id} className="share-row">
                    <span>
                      <NeedTag label={n.label} kind={n.kind} />
                      {n.note && <small>{n.note}</small>}
                    </span>
                    <Switch on={on} disabled={busyId === n.id} label={`Share ${n.label} with ${g.name}`} onChange={(v) => toggle(n, v)} />
                  </div>
                );
              })}
            </div>
          );
        })
      )}
      <p className="small muted" style={{ marginTop: 14 }}>
        Edit or delete saved needs on <a href="#/profile" className="link-coral">My Profile</a>.
      </p>
    </Panel>
  );
}
