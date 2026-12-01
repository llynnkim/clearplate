import { useState } from 'react';
import { Avatar, avatarTone, Icon, KindBadge, NeedTag, StatusPill } from './ui.jsx';
import { checkDish, NEED_KINDS, termsForNeed } from '../lib/matching.js';
import { displayName, personName } from '../lib/store.js';

export default function Needs({ g, openNeed }) {
  // Which needs to include in the filter. New needs are included by default.
  const [off, setOff] = useState(() => new Set());
  const active = g.needs.filter((n) => !off.has(n.id));
  const toggle = (id) =>
    setOff((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const withoutNeeds = g.people.filter((p) => !g.needs.some((n) => n.personId === p.id));

  return (
    <div>
      <div className="notice notice-sage">
        <Icon name="lock" size={16} />
        <span>
          Each person chose what to share with this gathering. You only see what they shared — and it disappears from here
          if they change their mind. You can edit only your own.
        </span>
      </div>

      <div className="needs-grid">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2 className="h3">Needs by person</h2>
              <button type="button" className="btn btn-coral btn-sm" onClick={() => openNeed(null)}>
                <Icon name="plus" size={16} /> Share a need
              </button>
            </div>
            <div className="needs-table" role="table" aria-label="Needs by person">
              <div className="nt-row nt-headrow" role="row">
                <span role="columnheader">Person</span>
                {Object.values(NEED_KINDS).map((k) => <span key={k.label} role="columnheader">{k.group}</span>)}
              </div>
              {g.people.map((p) => (
                <div key={p.id} className="nt-row" role="row">
                  <span className="nt-person" role="cell">
                    <Avatar name={p.name} tone={avatarTone(g, p.id)} size={32} />
                    {displayName(p)}
                    {p.isMe && (
                      <button type="button" className="icon-btn sm" onClick={() => openNeed(null)} aria-label="Share a need">
                        <Icon name="plus" size={16} />
                      </button>
                    )}
                  </span>
                  {Object.entries(NEED_KINDS).map(([kind, meta]) => {
                    const list = g.needs.filter((n) => n.personId === p.id && n.kind === kind);
                    return (
                      <span key={kind} role="cell" className="nt-cell" data-label={meta.group}>
                        {list.length ? list.map((n) => <NeedTag key={n.id} label={n.label} kind={n.kind} showKind={false} onClick={p.isMe ? () => openNeed(n) : undefined} />) : <span className="dash">—</span>}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
            {withoutNeeds.length > 0 && (
              <p className="muted small nt-foot">
                <Icon name="eye" size={14} /> {withoutNeeds.map((p) => personName(g, p.id)).join(', ')}{' '}
                {withoutNeeds.length === 1 ? 'hasn’t' : 'haven’t'} shared anything. That doesn’t mean they have no needs.
              </p>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="h3">Check dishes against selected needs</h2>
              <span className="muted small">Untick a need to see dishes without it</span>
            </div>
            {g.needs.length === 0 ? (
              <p className="muted">Once someone shares a need, dishes are checked against it here.</p>
            ) : (
              <div className="filter-chips wrap">
                {g.needs.map((n) => (
                  <label key={n.id} className={`chip check-chip ${off.has(n.id) ? '' : 'on'}`}>
                    <input type="checkbox" checked={!off.has(n.id)} onChange={() => toggle(n.id)} />
                    <span className="box" aria-hidden="true">{!off.has(n.id) && <Icon name="check" size={12} stroke={3} />}</span>
                    {n.label} · {personName(g, n.personId)}
                  </label>
                ))}
              </div>
            )}
            <div className="dish-check-list">
              {g.dishes.length === 0 && <p className="muted pad">No dishes yet.</p>}
              {g.needs.length > 0 && active.length === 0 && g.dishes.length > 0 && (
                <p className="muted small pad">Every need is unticked, so nothing is being checked.</p>
              )}
              {g.dishes.map((d) => {
                const c = checkDish(d, active);
                const detail =
                  c.status === 'conflict'
                    ? [...new Set(c.conflicts.map((x) => `${x.ingredientName} · ${x.need.label} (${NEED_KINDS[x.need.kind].label.toLowerCase()})`))].join(', ')
                    : c.status === 'confirm'
                      ? c.reason
                      : d.ingredients.length + ' ingredients listed';
                return (
                  <div key={d.id} className="dcl-row">
                    <span>
                      <strong>{d.name}</strong>
                      <small>{d.bringerId ? personName(g, d.bringerId) : 'Unclaimed'} · {detail}</small>
                    </span>
                    <StatusPill status={c.status} />
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card ink-card">
            <h2 className="h3">Ingredients requiring attention</h2>
            {g.needs.length === 0 && <p className="ink-muted">Nothing entered yet.</p>}
            {g.needs.map((n) => {
              const { terms } = termsForNeed(n);
              return (
                <button key={n.id} type="button" className="attn-row" onClick={() => openNeed(n)} disabled={!g.people.find((p) => p.id === n.personId)?.isMe}>
                  <span className="attn-top"><NeedTag label={n.label} kind={n.kind} /> {personName(g, n.personId)}</span>
                  <small>
                    {n.kind === 'crosscontact'
                      ? n.note || 'Ask about prep and shared equipment — not checkable from ingredients.'
                      : `Looks for: ${terms.slice(0, 8).join(', ')}${terms.length > 8 ? ` +${terms.length - 8} more` : ''}`}
                  </small>
                </button>
              );
            })}
          </section>

          <section className="card">
            <h2 className="h3">How to read statuses</h2>
            <div className="legend-block">
              <StatusPill status="conflict" />
              <p className="small muted">A listed ingredient matches a need entered here.</p>
              <StatusPill status="confirm" />
              <p className="small muted">Ingredients are missing, vague or marked “not sure.”</p>
              <StatusPill status="none" />
              <p className="small muted">Nothing listed matches — but hidden ingredients, prep and cross-contact aren’t checked.</p>
            </div>
            <p className="serif accent-line">ClearPlate never labels food as allergy-safe.</p>
          </section>

          <section className="card">
            <h2 className="h3">Not every need is the same</h2>
            <div className="kind-list">
              {Object.entries(NEED_KINDS).map(([k, meta]) => (
                <div key={k} className="kind-row">
                  <KindBadge kind={k} />
                  <span className="small muted">{meta.blurb}</span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
