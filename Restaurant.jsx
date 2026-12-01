import { useState } from 'react';
import { AvatarStack, Icon, NeedTag, SampleBadge, StatusPill } from '../components/ui.jsx';
import { CheckingPicker, useCheckingGathering } from './Explore.jsx';
import { checkRestaurant, restaurantById, staffQuestions } from '../lib/restaurants.js';
import { personName, toggleSavedRestaurant, toggleShortlist } from '../lib/store.js';
import { go } from '../lib/router.js';

// "Olive & Ember" → Olive & <em>Ember</em>
function Title({ name }) {
  const i = name.lastIndexOf(' ');
  if (i < 0) return <h1 className="h1">{name}</h1>;
  return <h1 className="h1">{name.slice(0, i + 1)}<em className="accent">{name.slice(i + 1)}</em></h1>;
}

export default function Restaurant({ state, rid, gid, onToast }) {
  const r = restaurantById(rid);
  const { g, options } = useCheckingGathering(state, gid);
  const [filter, setFilter] = useState('all'); // all | hide | confirm
  const [busy, setBusy] = useState(false);

  if (!r) {
    return (
      <div className="empty-page">
        <h1 className="h1">Restaurant not found</h1>
        <a href="#/explore" className="btn btn-ink"><Icon name="chevronLeft" /> Back to Explore</a>
      </div>
    );
  }

  const needs = g?.needs || [];
  const { results } = checkRestaurant(r, needs);
  const saved = state.savedRestaurants.includes(r.id);
  const shortlisted = g?.restaurantIds?.includes(r.id);
  const questions = staffQuestions(r, needs);
  const dimmed = (s) => (filter === 'hide' && s === 'conflict') || (filter === 'confirm' && s !== 'confirm');
  const dimCount = results.filter((x) => dimmed(x.check.status)).length;
  const silent = g ? g.people.filter((p) => !g.needs.some((n) => n.personId === p.id)) : [];

  const shortlist = async () => {
    setBusy(true);
    try {
      const on = await toggleShortlist(g.id, r);
      onToast(on ? `Added ${r.name} to ${g.name}` : `Removed ${r.name} from ${g.name}`);
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const copyQuestions = async () => {
    const text = `Questions for ${r.name}:\n` + questions.map((q, i) => `${i + 1}. ${q}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onToast('Questions copied — paste them into your group chat');
    } catch {
      onToast('Couldn’t copy. Select the questions and copy them yourself.', 'error');
    }
  };

  return (
    <div className="page">
      <a href={`#/explore${g ? `/${g.id}` : ''}`} className="back-link"><Icon name="chevronLeft" size={16} /> Back to Explore</a>

      <div className="r-head">
        <div className="photo-ph r-photo" aria-hidden="true"><Icon name="camera" /><span>Photo: {r.name} dining room</span></div>
        <div className="r-info">
          <p className="g-kicker"><SampleBadge /> Illustrative restaurant — not verified</p>
          <Title name={r.name} />
          <p className="g-meta">
            <span><Icon name="utensils" size={16} /> {r.cuisine}</span>
            <span>{r.price}</span>
            {r.rating && <span>★ {r.rating} · {r.reviews} reviews</span>}
            <span><Icon name="pin" size={16} /> {r.address}</span>
            <span><Icon name="clock" size={16} /> {r.hours}</span>
          </p>
          <p className="g-desc">{r.blurb} Menu notes below are sample data; ask staff about preparation and shared equipment.</p>
          <div className="btn-row">
            <button type="button" className={`btn btn-outline ${saved ? 'is-saved' : ''}`} onClick={() => toggleSavedRestaurant(r.id).catch((e) => onToast(e.message, 'error'))}>
              <Icon name="heart" size={16} /> {saved ? 'Saved' : 'Save'}
            </button>
            {g?.kind === 'eatout' && (
              <button type="button" className={`btn ${shortlisted ? 'btn-coral' : 'btn-ink'}`} onClick={shortlist} disabled={busy}>
                <Icon name={shortlisted ? 'check' : 'plus'} /> {shortlisted ? `Added to ${g.name}` : `Add to ${g.name}`}
              </button>
            )}
          </div>
          {g && g.kind !== 'eatout' && (
            <p className="small muted" style={{ marginTop: 10 }}>{g.name} is a potluck. Create an “Eat out” gathering to shortlist restaurants.</p>
          )}
        </div>
      </div>

      <div className="r-filter card">
        <span className="r-filter-label"><Icon name="filter" size={16} /> {g ? <>Filter for {g.name}:</> : 'Filter:'}</span>
        <div className="filter-chips">
          <button type="button" className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>Show all · {r.menu.length}</button>
          <button type="button" className={`chip ${filter === 'hide' ? 'on' : ''}`} onClick={() => setFilter('hide')}>Dim potential conflicts</button>
          <button type="button" className={`chip ${filter === 'confirm' ? 'on' : ''}`} onClick={() => setFilter('confirm')}>Needs confirmation only</button>
        </div>
        {g && <span className="r-filter-people"><AvatarStack g={g} max={5} size={28} /></span>}
        <CheckingPicker g={g} options={options} onPick={(id) => go(`/r/${r.id}/${id}`)} />
      </div>

      <div className="needs-grid">
        <section className="card">
          <div className="card-head">
            <h2 className="h3">Menu preview</h2>
            <span className="muted small">{r.menu.length - dimCount} of {r.menu.length} items highlighted</span>
          </div>
          {!needs.length && (
            <p className="notice"><Icon name="info" size={16} /><span>{g ? `Nobody in ${g.name} has shared a need yet, so items aren’t checked.` : 'Pick a gathering to check items against its shared needs.'}</span></p>
          )}
          <ul className="menu-list">
            {results.map(({ item: it, check }) => {
              const byNeed = [...new Map(check.conflicts.map((c) => [c.need.id, c.need])).values()];
              return (
                <li key={it.id} className={`menu-item ${dimmed(check.status) ? 'dim' : ''}`}>
                  <div className="mi-top">
                    <strong>{it.name} <span className="muted">${it.price}</span></strong>
                    <StatusPill status={check.status} />
                  </div>
                  <p className="small muted">{it.ingredients.length ? it.ingredients.join(', ') : <span className="warn-text">Ingredients not listed by restaurant</span>}</p>
                  {byNeed.length > 0 && (
                    <div className="mi-needs">
                      {byNeed.map((n) => (
                        <span key={n.id} className="mi-need"><NeedTag label={n.label} kind={n.kind} size="sm" /> <small className="muted">{personName(g, n.personId)}</small></span>
                      ))}
                    </div>
                  )}
                  {it.note && <p className="small warn-text"><Icon name="help" size={14} /> {it.note}</p>}
                </li>
              );
            })}
          </ul>
          {dimCount > 0 && (
            <p className="small muted nt-foot"><Icon name="eye" size={14} /> {dimCount} {dimCount === 1 ? 'item' : 'items'} dimmed by your filter — still visible so nothing is hidden by surprise.</p>
          )}
        </section>

        <aside className="stack">
          <section className="card warn-card">
            <h2 className="h3"><Icon name="alert" /> Missing or unverified</h2>
            <ul className="dot-list">
              {r.missing.map((m) => <li key={m}>{m}</li>)}
              <li>Menu last updated: unknown (sample data)</li>
            </ul>
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="h3">Questions to ask staff</h2>
              <Icon name="message" className="coral" />
            </div>
            {questions.length ? (
              <>
                <ol className="q-list">{questions.map((q) => <li key={q}>{q}</li>)}</ol>
                <button type="button" className="btn btn-ink btn-block" onClick={copyQuestions}>Copy questions to share</button>
              </>
            ) : (
              <p className="muted small">Once your group shares needs, ClearPlate suggests questions to ask here.</p>
            )}
          </section>

          {g && (
            <section className="card">
              <h2 className="h3">Checking for {g.name}</h2>
              <div className="tag-wrap" style={{ margin: '12px 0' }}>
                {g.needs.map((n) => <NeedTag key={n.id} label={n.label} kind={n.kind} />)}
              </div>
              {silent.length > 0 && (
                <p className="small muted">{silent.map((p) => personName(g, p.id)).join(', ')} {silent.length === 1 ? 'hasn’t' : 'haven’t'} shared any needs yet.</p>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
