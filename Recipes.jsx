// Recipes — v2 (Figma "App · Recipes"). A small library of SAMPLE recipes,
// each checked against the needs shared in the gathering you pick.
import { useState } from 'react';
import { Avatar, avatarTone, Icon, Switch } from '../components/ui.jsx';
import { CATEGORY_LABEL, ContextPicker, minutesText, RecipeStatus, useRecipeContext } from '../components/RecipeBits.jsx';
import { checkRecipe, RECIPES, recipeById } from '../lib/recipes.js';
import { normalize } from '../lib/matching.js';
import { dismissSuggestion, personName } from '../lib/store.js';
import { go } from '../lib/router.js';

const FILTERS = [
  ['all', 'All'],
  ['main', 'Mains'],
  ['side', 'Sides'],
  ['dessert', 'Desserts'],
  ['drink', 'Drinks'],
];

export default function Recipes({ state, onToast }) {
  const ctx = useRecipeContext(state);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [hide, setHide] = useState(true);
  const hasNeeds = ctx.needs.length > 0;

  const query = normalize(q);
  const rows = RECIPES.map((r) => ({ r, check: checkRecipe(r, ctx.needs) }));
  const matching = rows.filter(({ r }) => {
    if (filter === 'saved') return state.savedRecipes.includes(r.id);
    if (filter !== 'all' && r.category !== filter) return false;
    if (!query) return true;
    return normalize(`${r.name} ${r.ingredients.map((i) => i.name).join(' ')}`).includes(query);
  });
  const shown = matching.filter(({ check }) => !(hide && hasNeeds && check.status === 'conflict'));
  const hidden = matching.length - shown.length;

  const incoming = state.recipeSuggestions.filter((s) => s.toUser === state.me.id && recipeById(s.recipeId));
  const canMake = ctx.g && ctx.g.kind !== 'eatout';

  const make = (r) => {
    if (canMake) go(`/g/${ctx.g.id}/dish/recipe/${r.id}`);
    else go(`/recipe/${r.id}`);
  };

  return (
    <div className="page rx">
      <header className="rx-head">
        <h1>Recipes</h1>
        <p>Ideas to bring, checked against what your group shared. Make one or suggest it to a friend.</p>
      </header>

      <div className="rx-tools">
        <ContextPicker ctx={ctx} dark />
        <label className="rx-search">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes or ingredients" aria-label="Search recipes or ingredients" />
        </label>
      </div>

      <div className="rx-filters">
        <div className="seg" role="radiogroup" aria-label="Category">
          {[...FILTERS, ...(state.features.votes ? [['saved', 'Saved']] : [])].map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={filter === k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>
              {label}
            </button>
          ))}
        </div>
        <label className="rx-hide">
          <span>Hide recipes with conflicts</span>
          <Switch on={hide} onChange={setHide} label="Hide recipes with conflicts" />
        </label>
      </div>

      {incoming.map((s) => {
        const r = recipeById(s.recipeId);
        const g = state.gatherings.find((x) => x.id === s.gatheringId);
        const from = g ? personName(g, s.fromUser) : 'Someone';
        return (
          <div key={s.id} className="rx-suggestion">
            <Avatar name={from} tone={g ? avatarTone(g, s.fromUser) : 'sage'} size={38} />
            <span className="rx-suggestion-text">
              <strong>{from} suggested a recipe for you</strong>
              <small>{r.name}{g ? ` · for ${g.name}` : ''}{s.message ? ` · “${s.message}”` : ''}</small>
            </span>
            <a href={`#/recipe/${r.id}`} className="btn btn-ink btn-sm" onClick={() => g && ctx.set(g.id)}>Take a look</a>
            <button
              type="button"
              className="icon-btn sm"
              aria-label="Dismiss suggestion"
              onClick={() => dismissSuggestion(s.id).catch((e) => onToast(e.message, 'error'))}
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        );
      })}

      <p className="rx-count muted small">
        <span className="sample-badge">Sample recipes</span> {shown.length} {shown.length === 1 ? 'recipe' : 'recipes'}
        {hasNeeds ? ` checked against ${ctx.g ? `what ${ctx.g.name} shared` : 'your saved needs'}` : ctx.g ? ` · nobody in ${ctx.g.name} has shared a need yet` : ''}
        {hidden > 0 && (
          <> · {hidden} hidden for listing a conflict <button type="button" className="link-coral rx-show" onClick={() => setHide(false)}>Show them</button></>
        )}
      </p>

      {shown.length === 0 ? (
        <div className="card rx-empty">
          <p>{filter === 'saved' ? 'You haven’t saved any recipes yet.' : 'No recipes match that.'}</p>
        </div>
      ) : (
        <div className="rx-grid">
          {shown.map(({ r, check }) => (
            <article key={r.id} className="card rx-card">
              <a href={`#/recipe/${r.id}`} className="photo-ph rx-photo" aria-hidden="true" tabIndex={-1}>
                <Icon name="camera" />
                <span>Photo: {r.name.toLowerCase()}</span>
              </a>
              <div className="rx-card-body">
                <h2><a href={`#/recipe/${r.id}`}>{r.name}</a></h2>
                <p className="muted">{CATEGORY_LABEL[r.category]} · {minutesText(r.minutes)} · Serves {r.serves}</p>
                <RecipeStatus check={check} hasNeeds={hasNeeds} />
                <div className="rx-card-actions">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => make(r)} title={canMake ? `Add it to ${ctx.g.name}` : 'Open the recipe to pick a potluck'}>
                    I’ll make this
                  </button>
                  <a href={`#/recipe/${r.id}/suggest`} className="rx-suggest-link"><Icon name="share" size={16} /> Suggest to a friend</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="rx-foot muted small">
        <Icon name="info" size={14} /> These are simple sample recipes written for this prototype. ClearPlate only compares their listed ingredients with
        the needs people shared. It can’t check brands, how food is prepared, or cross-contact, so “No listed conflicts” never means safe.
      </p>
    </div>
  );
}
