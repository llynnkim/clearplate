// Recipe detail — v2 (Figma "App · Recipe detail").
// #/recipe/<id>  ·  #/recipe/<id>/suggest (scrolls to "Suggest it to a friend")
import { useEffect, useRef, useState } from 'react';
import { Avatar, avatarTone, Icon, NeedTag } from '../components/ui.jsx';
import { CATEGORY_LABEL, ContextPicker, minutesText, RecipeStatus, useRecipeContext } from '../components/RecipeBits.jsx';
import { kindWord } from '../components/DishStatus.jsx';
import { checkRecipe, recipeById, recipeIngredients } from '../lib/recipes.js';
import { vagueHint } from '../lib/matching.js';
import { firstName } from '../lib/format.js';
import { personName, postToWall, suggestRecipe, toggleSavedRecipe } from '../lib/store.js';
import { go } from '../lib/router.js';

const ORDER = ['allergy', 'intolerance', 'preference', 'dislike', 'crosscontact', 'other'];

export default function RecipeDetail({ state, recipeId, focus, onToast }) {
  const r = recipeById(recipeId);
  const ctx = useRecipeContext(state);
  const suggestRef = useRef(null);
  useEffect(() => {
    if (focus === 'suggest') suggestRef.current?.scrollIntoView({ block: 'center' });
  }, [focus]);

  if (!r) {
    return (
      <div className="empty-page">
        <h1 className="h1">Recipe not found</h1>
        <a href="#/recipes" className="btn btn-ink"><Icon name="chevronLeft" /> Back to Recipes</a>
      </div>
    );
  }

  const g = ctx.g;
  const needs = [...ctx.needs].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const check = checkRecipe(r, needs);
  const ings = recipeIngredients(r);
  const hits = [...check.conflicts, ...check.dislikes];
  const who = (n) => (g ? personName(g, n.personId) : 'You');
  const saved = state.savedRecipes.includes(r.id);
  const canBring = g && g.kind !== 'eatout';

  return (
    <div className="page rd">
      <a href="#/recipes" className="back-link"><Icon name="chevronLeft" size={16} /> Recipes</a>
      <div className="rd-cols">
        <div className="rd-left">
          <div className="photo-ph rd-photo" aria-hidden="true"><Icon name="camera" /><span>Photo: {r.name.toLowerCase()}</span></div>
          <div ref={suggestRef} className="rd-suggest-wrap">
            <SuggestCard r={r} g={g} state={state} check={check} onToast={onToast} autoFocus={focus === 'suggest'} />
          </div>
        </div>

        <div className="rd-right">
          <p className="rd-meta">{CATEGORY_LABEL[r.category]} · {minutesText(r.minutes)} · Serves {r.serves} <span className="sample-badge">Sample recipe</span></p>
          <h1 className="rd-title">{r.name}</h1>
          <p className="muted rd-blurb">{r.blurb}</p>

          <section className="card rd-check" aria-live="polite">
            <div className="rd-check-head">
              <RecipeStatus check={check} hasNeeds={needs.length > 0} />
              <ContextPicker ctx={ctx} />
            </div>
            {needs.length === 0 ? (
              <p className="muted small">{g ? `Nobody in ${g.name} has shared a need yet, so there’s nothing to check against.` : 'You haven’t saved any needs yet.'}</p>
            ) : (
              <ul className="rd-needs">
                {needs.map((n) => {
                  const matched = [...new Set(hits.filter((c) => c.need.id === n.id).map((c) => c.ingredientName))];
                  return (
                    <li key={n.id} className={matched.length ? (n.kind === 'dislike' ? 'hit-dislike' : 'hit') : ''}>
                      <NeedTag v2 kind={n.kind} label={<>{n.label} <span className="kind-word">{kindWord(n.kind)}</span></>} />
                      <span className="rd-need-who">{who(n)}</span>
                      <span className="rd-need-result">
                        {matched.length ? matched.join(', ') : n.kind === 'crosscontact' ? 'Ask about prep' : n.kind === 'other' ? 'A note, not checked' : 'Not listed'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="rd-check-foot">Only checks the listed ingredients. Brands, prep and cross-contact can’t be checked here, so check labels and ask.</p>
          </section>

          <h2 className="rd-h2">Ingredients</h2>
          <ul className="rd-ings">
            {r.ingredients.map((x, i) => {
              const id = ings[i].id;
              const c = check.conflicts.filter((y) => y.ingredientId === id);
              const d = check.dislikes.filter((y) => y.ingredientId === id);
              const hint = vagueHint(ings[i]);
              const note = c.length
                ? `Contains ${[...new Set(c.map((y) => y.need.label.toLowerCase()))].join(', ')} · ${[...new Set(c.map((y) => who(y.need)))].join(', ')}`
                : d.length
                  ? `${[...new Set(d.map((y) => who(y.need)))].join(', ')} ${d.length === 1 && who(d[0].need) === 'You' ? 'skip' : 'skips'} this (dislike)`
                  : hint || x.note;
              return (
                <li key={id} className={c.length ? 'conflict' : hint && !c.length ? 'confirm' : ''}>
                  <span className="rd-ing-name">{x.amount} {x.name}</span>
                  {note && <span className="rd-ing-note">{note}</span>}
                </li>
              );
            })}
          </ul>

          <h2 className="rd-h2">Steps</h2>
          <ol className="rd-steps">
            {r.steps.map((s, i) => (
              <li key={i}><span className="rd-step-n">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>

          <div className="rd-actions">
            <button
              type="button"
              className="btn btn-coral"
              disabled={!canBring}
              onClick={() => go(`/g/${g.id}/dish/recipe/${r.id}`)}
              title={canBring ? '' : 'Pick one of your potlucks above'}
            >
              <Icon name="basket" size={18} /> {canBring ? `Bring this to ${g.name}` : 'Bring this to a potluck'}
            </button>
            {state.features.votes && (
              <button type="button" className={`btn btn-outline ${saved ? 'rd-saved' : ''}`} aria-pressed={saved} onClick={() => toggleSavedRecipe(r.id).catch((e) => onToast(e.message, 'error'))}>
                <Icon name="heart" size={18} /> {saved ? 'Saved' : 'Save'}
              </button>
            )}
          </div>
          {!canBring && <p className="muted small">To bring it, pick one of your upcoming potlucks in the box above.</p>}
          {canBring && <p className="muted small">Opens Add a dish with the ingredients filled in. You can change anything before saving.</p>}
        </div>
      </div>
    </div>
  );
}

function SuggestCard({ r, g, state, check, onToast, autoFocus }) {
  const others = g ? g.people.filter((p) => !p.isMe) : [];
  const [to, setTo] = useState([]);
  const [everyone, setEveryone] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const names = everyone ? 'Everyone' : to.map((id) => firstName(personName(g, id))).join(' and ');
  const defaultMsg = g ? `${names ? `${names}, w` : 'W'}ant to bring this to ${g.name}?` : '';
  const toggle = (id) => {
    setEveryone(false);
    setTo((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  };

  if (!state.features.votes) {
    return (
      <section className="card rd-suggest">
        <h2>Suggest it to a friend</h2>
        <p className="muted small">Suggestions need a database update (supabase/migration-7.sql).</p>
      </section>
    );
  }
  if (!g || others.length === 0) {
    return (
      <section className="card rd-suggest">
        <h2>Suggest it to a friend</h2>
        <p className="muted small">{g ? `Nobody else is in ${g.name} yet.` : 'Pick a gathering above to suggest it to people in it.'}</p>
      </section>
    );
  }

  const send = async () => {
    const text = (message.trim() || defaultMsg).slice(0, 300);
    setBusy(true);
    try {
      if (everyone) {
        await postToWall(g.id, `Recipe idea: ${r.name} (a ClearPlate sample recipe). ${text}`);
        onToast(`Posted to the ${g.name} Wall`);
      } else {
        const n = await suggestRecipe(g.id, r, to, text);
        onToast(`Sent to ${n === 1 ? names : `${n} people`}. They’ll see it on the ${g.name} page.`);
      }
      setTo([]);
      setEveryone(false);
      setMessage('');
    } catch (e) {
      onToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card rd-suggest">
      <h2>Suggest it to a friend</h2>
      <div className="rd-people" role="group" aria-label="Who to suggest it to">
        {others.map((p) => {
          const on = !everyone && to.includes(p.id);
          return (
            <button key={p.id} type="button" className={`rd-person ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(p.id)} autoFocus={autoFocus && p === others[0]}>
              <Avatar name={p.name} tone={avatarTone(g, p.id)} size={26} /> {firstName(p.name)}
            </button>
          );
        })}
        {state.features.wall && (
          <button type="button" className={`rd-person ${everyone ? 'on' : ''}`} aria-pressed={everyone} onClick={() => { setEveryone((x) => !x); setTo([]); }}>
            <Icon name="users" size={16} /> Everyone (Wall)
          </button>
        )}
      </div>
      <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={defaultMsg} maxLength={300} aria-label="Message" />
      {check.status === 'conflict' && <p className="small warn-text">This recipe lists something someone in {g.name} shared. Mention a swap if you suggest it.</p>}
      <button type="button" className="btn btn-ink btn-block" disabled={busy || (!everyone && !to.length)} onClick={send}>
        <Icon name="send" size={16} /> {busy ? 'Sending…' : 'Send suggestion'}
      </button>
      <p className="muted small">{everyone ? 'Posts on the gathering’s Wall.' : 'Only the people you pick see it, in their Recipes page. Nothing is texted or emailed.'}</p>
    </section>
  );
}
