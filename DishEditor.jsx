// Add / edit a dish — v2 (Figma "App · Add a dish").
// A full page: #/g/<id>/dish/new[/<category>] and #/g/<id>/dish/<dishId>.
// Left: the dish form. Right: a live check against what the group shared,
// plus an optional swap suggestion. Never says a dish is safe.
import { useState } from 'react';
import { Icon, NeedTag } from '../components/ui.jsx';
import DishQuestions from '../components/DishQuestions.jsx';
import DishStatus, { kindWord } from '../components/DishStatus.jsx';
import { CHECK_LIMITS, checkDish } from '../lib/matching.js';
import { suggestSwaps } from '../lib/swaps.js';
import { recipeById } from '../lib/recipes.js';
import { CATEGORIES } from '../lib/format.js';
import { go } from '../lib/router.js';
import { canEditDish, canRemoveDish, claimDish, deleteDish, displayName, personName, saveDish, uid, useStore } from '../lib/store.js';

const splitNames = (text) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
const ORDER = ['allergy', 'intolerance', 'preference', 'dislike', 'crosscontact', 'other'];

export default function DishEditor({ g, dishId, defaultCategory, onToast }) {
  // #/g/<id>/dish/recipe/<recipeId>: a new dish filled in from a sample recipe.
  const recipe = dishId === 'recipe' ? recipeById(defaultCategory) : null;
  const isNew = !dishId || dishId === 'new' || dishId === 'recipe';
  const dish = isNew ? null : g.dishes.find((d) => d.id === dishId);
  if (!isNew && !dish) {
    return (
      <div className="empty-page">
        <h1 className="h1">This dish isn’t here anymore</h1>
        <p className="muted">It may have been removed from the board.</p>
        <a href={`#/g/${g.id}`} className="btn btn-ink"><Icon name="chevronLeft" /> Back to {g.name}</a>
      </div>
    );
  }
  return <Editor key={dish?.id || recipe?.id || 'new'} g={g} dish={dish} recipe={recipe} defaultCategory={recipe ? recipe.category : defaultCategory} focusAsk={Boolean(dish) && defaultCategory === 'ask'} onToast={onToast} />;
}

function Editor({ g, dish, recipe, defaultCategory, focusAsk, onToast }) {
  const state = useStore();
  const editing = Boolean(dish);
  const me = g.people.find((p) => p.isMe);
  const back = `/g/${g.id}`;
  const validCat = CATEGORIES.some((c) => c.key === defaultCategory) ? defaultCategory : 'main';
  const [v, setV] = useState(() =>
    dish
      ? { ...dish, ingredients: dish.ingredients.map((i) => ({ ...i })) }
      : recipe
        ? {
            name: recipe.name,
            category: recipe.category,
            description: 'From a ClearPlate sample recipe.',
            ingredients: recipe.ingredients.map((x) => ({ id: uid(), name: x.name, unsure: false })),
            bringerId: me?.id || null,
          }
        : { name: '', category: validCat, description: '', ingredients: [], bringerId: me?.id || null }
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [swapped, setSwapped] = useState(null); // text shown after a swap is applied

  // People who aren't the creator, the bringer or the host can look but not edit
  // (the database blocks it too).
  const readOnly = editing && !canEditDish(g, dish);
  const canRemove = editing && canRemoveDish(g, dish);
  const host = g.people.find((p) => p.isHost);
  const hostName = host?.name || 'the host';
  const editors = editing
    ? [...new Set([dish.createdBy, dish.bringerId].filter((pid) => pid && pid !== host?.id))]
        .map((pid) => g.people.find((p) => p.id === pid)?.name)
        .filter(Boolean)
    : [];
  const cat = CATEGORIES.find((c) => c.key === v.category);

  // ── ingredients ──
  const addIngredients = (text) => {
    const names = splitNames(text);
    if (!names.length) return;
    setV((x) => ({ ...x, ingredients: [...x.ingredients, ...names.map((name) => ({ id: uid(), name, unsure: false }))] }));
    setDraft('');
    setSwapped(null);
  };
  const removeIng = (id) => {
    setV((x) => ({ ...x, ingredients: x.ingredients.filter((i) => i.id !== id) }));
    setSwapped(null);
  };
  const toggleUnsure = (id) =>
    setV((x) => ({ ...x, ingredients: x.ingredients.map((i) => (i.id === id ? { ...i, unsure: !i.unsure } : i)) }));

  // Live check uses what's in the form, including an ingredient still being typed.
  const liveIngs = draft.trim() ? [...v.ingredients, { id: '_draft', name: draft.trim() }] : v.ingredients;
  const check = checkDish({ ...v, ingredients: liveIngs }, g.needs);
  const conflictKind = new Map();
  [...check.conflicts, ...check.dislikes].forEach((c) => {
    const prev = conflictKind.get(c.ingredientId);
    if (!prev || ORDER.indexOf(c.need.kind) < ORDER.indexOf(prev)) conflictKind.set(c.ingredientId, c.need.kind);
  });
  const vagueIds = new Set(check.vague.map((x) => x.ingredientId));

  // One swap suggestion: the first person whose matched ingredients all have a common swap.
  const swap = (() => {
    if (readOnly || draft.trim()) return null;
    const people = [...new Set(check.conflicts.map((c) => c.need.personId))];
    for (const pid of people) {
      const needs = g.needs.filter((n) => n.personId === pid && n.kind !== 'crosscontact');
      const s = suggestSwaps(v.ingredients, needs);
      if (s) return { ...s, personId: pid };
    }
    return null;
  })();
  const useSwap = () => {
    setV((x) => ({ ...x, ingredients: swap.ingredients }));
    setSwapped(swap.swaps.map((s) => `${s.from} → ${s.to}`).join(', '));
  };

  // ── actions ──
  const save = async () => {
    if (!v.name.trim()) {
      setError('Give the dish a name.');
      document.getElementById('dish-name')?.focus();
      return;
    }
    const ingredients = draft.trim()
      ? [...v.ingredients, ...splitNames(draft).map((name) => ({ id: uid(), name, unsure: false }))]
      : v.ingredients;
    setBusy(true);
    try {
      await saveDish(g.id, { ...v, ingredients });
      onToast(editing ? `Updated ${v.name.trim()}` : v.bringerId === me?.id ? `You’re bringing ${v.name.trim()}` : `Added ${v.name.trim()}`);
      go(back);
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${dish.name} from the board for everyone?`)) return;
    setBusy(true);
    try {
      await deleteDish(g.id, dish);
      onToast(`Removed ${dish.name}`);
      go(back);
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };
  const claim = async () => {
    setBusy(true);
    try {
      await claimDish(g.id, dish);
      onToast(`You’re bringing ${dish.name}`);
      go(back);
    } catch (e) {
      onToast(e.message, 'error');
      setBusy(false);
    }
  };

  // Rows for "What the ingredient list shows": one row per shared need, grouped so
  // the same need from several people shows once. Like the dish board, rows never
  // name anyone: only the need, its type, and the listed ingredients it matched.
  // Your own needs are marked "Yours" so you can tell them apart.
  const needGroups = (() => {
    const map = new Map();
    for (const n of g.needs) {
      const key = `${n.kind}:${n.label.trim().toLowerCase()}`;
      const row = map.get(key) || { key, kind: n.kind, label: n.label, ids: new Set(), people: new Set(), mine: false };
      row.ids.add(n.id);
      row.people.add(n.personId);
      if (n.personId === me?.id) row.mine = true;
      map.set(key, row);
    }
    return [...map.values()]
      .map((row) => ({
        ...row,
        hits: [...new Set([...check.conflicts, ...check.dislikes].filter((c) => row.ids.has(c.need.id)).map((c) => c.ingredientName))],
      }))
      .sort((a, b) => (b.hits.length > 0) - (a.hits.length > 0) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  })();
  const swapFor = swap
    ? (() => {
        const labels = [...new Set(check.conflicts.filter((c) => c.need.personId === swap.personId).map((c) => c.need.label.toLowerCase()))].join(' and ');
        return swap.personId === me?.id ? `your ${labels} need` : `the ${labels} need shared here`;
      })()
    : '';
  const answerer = dish ? dish.bringerId || dish.createdBy : null;
  const answererName = answerer ? (answerer === me?.id ? 'you' : personName(g, answerer).split(' ')[0]) : 'the person bringing it';

  return (
    <div className="page de">
      <a href={`#${back}`} className="back-link"><Icon name="chevronLeft" size={16} /> {g.name}</a>
      <header className="de-head">
        <h1 className="h1">{readOnly ? dish.name : editing ? 'Edit dish' : 'Add a dish'}</h1>
        <p className="lede">
          {readOnly
            ? `${dish.bringerId ? `${personName(g, dish.bringerId)} ${dish.bringerId === me?.id ? 'are' : 'is'} bringing this` : 'Nobody is bringing this yet'} · ${cat?.label}`
            : editing
              ? 'Change anything below. We’ll check it again against what the group shared.'
              : recipe
                ? `Filled in from the ${recipe.name} sample recipe. Check the ingredients match what you’ll actually buy.`
                : `Claim the ${cat?.label.toLowerCase()} spot. We’ll check it against what the group shared.`}
        </p>
      </header>

      <div className="de-cols">
        <div className="de-main">
        <section className="card de-form">
          {readOnly && (
            <div className="notice">
              <Icon name="lock" size={16} />
              <span>
                Only {editors.length ? `${editors.join(' or ')} or ` : ''}the host, {hostName}, can edit this dish. If something looks
                wrong, like a missing ingredient, {state.features.dishQuestions ? 'ask below' : 'let them know'}.
                {!dish.bringerId && ' Nobody is bringing it yet, so you can claim it.'}
              </span>
            </div>
          )}
          <fieldset className="plain-fieldset" disabled={readOnly}>
            {!readOnly && (
              <div className={`field ${error ? 'has-error' : ''}`}>
                <label htmlFor="dish-name">Dish name</label>
                <input id="dish-name" value={v.name} autoFocus={!editing} onChange={(e) => { setV({ ...v, name: e.target.value }); setError(''); }} placeholder="Lemon ricotta cake" />
                {error && <p className="field-error" role="alert">{error}</p>}
              </div>
            )}

            <div className="field">
              <span className="label">Category</span>
              <div className="seg" role="radiogroup" aria-label="Category">
                {CATEGORIES.map((c) => (
                  <button key={c.key} type="button" role="radio" aria-checked={v.category === c.key} className={`chip ${v.category === c.key ? 'on' : ''}`} onClick={() => setV({ ...v, category: c.key })}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="dish-desc">Note for the group <span className="optional">(optional)</span></label>
              <input id="dish-desc" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder={readOnly ? '' : 'Light lemon cake, my grandmother’s recipe.'} />
            </div>

            <div className="field">
              <label htmlFor="ing-input">Ingredients</label>
              <div className="chip-input de-chips">
                {v.ingredients.map((i) => {
                  const kind = conflictKind.get(i.id);
                  return (
                    <span key={i.id} className={`ing editable ${kind ? `${kind === 'dislike' ? '' : 'ing-conflict '}ing-k-${kind}` : vagueIds.has(i.id) ? 'ing-vague' : ''}`}>
                      <button type="button" className="ing-toggle" onClick={() => toggleUnsure(i.id)} title="Tap to mark “not sure what’s in it”">
                        {kind && <Icon name={kind === 'allergy' ? 'alert' : kind === 'dislike' ? 'minusCircle' : 'help'} size={13} stroke={2.2} />}
                        {i.name}{i.unsure ? ' (not sure)' : ''}
                        {kind && <span className="sr-only">{kind === 'dislike' ? ' (someone dislikes this)' : ' (matches a shared need)'}</span>}
                      </button>
                      {!readOnly && (
                        <button type="button" className="ing-x" onClick={() => removeIng(i.id)} aria-label={`Remove ${i.name}`}><Icon name="x" size={12} /></button>
                      )}
                    </span>
                  );
                })}
                {readOnly && v.ingredients.length === 0 && <span className="muted small">No ingredients listed yet.</span>}
                {!readOnly && (
                  <div className="chip-input-row">
                    <input
                      id="ing-input"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addIngredients(draft);
                        } else if (e.key === 'Backspace' && !draft && v.ingredients.length) {
                          removeIng(v.ingredients[v.ingredients.length - 1].id);
                        }
                      }}
                      placeholder="Add an ingredient and press Enter"
                    />
                    <button type="button" className="icon-btn" onClick={() => addIngredients(draft)} aria-label="Add ingredient"><Icon name="plus" /></button>
                  </div>
                )}
              </div>
              {!readOnly && <p className="field-hint">List everything, including sauces, oils and toppings. Tap an ingredient to mark it “not sure.”</p>}
            </div>

            <div className="field">
              <label htmlFor="dish-bringer">Who’s bringing it?</label>
              <select id="dish-bringer" value={v.bringerId || ''} onChange={(e) => setV({ ...v, bringerId: e.target.value || null })}>
                <option value="">Nobody yet (leave it open)</option>
                {g.people.map((p) => (
                  <option key={p.id} value={p.id}>{displayName(p)}</option>
                ))}
              </select>
            </div>
          </fieldset>

          <div className="de-actions">
            {readOnly ? (
              <>
                {!dish.bringerId && (
                  <button type="button" className="btn btn-coral" onClick={claim} disabled={busy}><Icon name="check" /> I’ll bring it</button>
                )}
                <a href={`#${back}`} className="btn btn-outline">Back</a>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-coral" onClick={save} disabled={busy}>
                  {busy ? 'Saving…' : !editing && v.bringerId === me?.id ? 'Save and claim' : 'Save dish'}
                </button>
                <a href={`#${back}`} className="btn btn-outline">Cancel</a>
                {canRemove && (
                  <button type="button" className="btn btn-ghost danger de-remove" onClick={remove} disabled={busy}><Icon name="trash" size={16} /> Remove</button>
                )}
              </>
            )}
          </div>
        </section>
        {editing && state.features.dishQuestions && <DishQuestions g={g} dish={dish} onToast={onToast} autoFocus={focusAsk} />}
        </div>

        <aside className="de-side">
          <section className="card de-check" aria-live="polite">
            <div className="de-check-head">
              <h2>Checked against the group</h2>
              <DishStatus check={check} hasNeeds={g.needs.length > 0} />
            </div>
            <p className="de-names">Shown without names. Guests chose what to share.</p>
            {g.needs.length === 0 ? (
              <p className="muted small">Nobody in this gathering has shared a need yet, so there’s nothing to compare against.</p>
            ) : (
              <ul className="de-rows">
                {needGroups.map((row) => {
                  const others = row.people.size - (row.mine ? 1 : 0);
                  const who = row.mine
                    ? others > 0 ? `Yours and ${others} other${others === 1 ? '' : 's'}` : 'Yours'
                    : `${row.people.size} ${row.people.size === 1 ? 'guest' : 'guests'}`;
                  return (
                    <li key={row.key} className={row.hits.length ? (row.kind === 'dislike' ? 'hit-dislike' : 'hit') : ''}>
                      <span className="de-row-who">
                        <NeedTag v2 kind={row.kind} label={<>{row.label} <span className="kind-word">{kindWord(row.kind)}</span></>} />
                        <small className="muted">{who}</small>
                      </span>
                      <span className="de-row-result">
                        {row.hits.length
                          ? `Listed: ${row.hits.join(', ')}`
                          : row.kind === 'crosscontact'
                            ? 'Can’t be checked. Ask about prep'
                            : row.kind === 'other'
                              ? 'A note, not checked'
                              : row.kind === 'preference'
                                ? 'Fits'
                                : 'Not listed'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {check.vague.map((x) => (
              <p key={x.ingredientId} className="de-hint"><Icon name="help" size={16} /> <span><strong>{x.ingredientName}</strong>: {x.hint}</span></p>
            ))}
            {check.status === 'none' && g.needs.length > 0 && (
              <p className="de-meaning">
                <Icon name="info" size={16} />
                <span>
                  <strong>“No listed conflicts” isn’t a safety check.</strong> It only means none of the ingredients typed in match a need shared here.
                  {editing && answerer !== me?.id ? ` Ask ${answererName} about labels, how it’s made and cross-contact.` : ''}
                </span>
              </p>
            )}
            <p className="de-limits">{CHECK_LIMITS}</p>
          </section>

          {swap && (
            <section className="card de-swap">
              <h3><Icon name="book" size={16} /> A version everyone can eat</h3>
              <ul>
                {swap.swaps.map((s) => (
                  <li key={s.ingredientId}><span className="strike">{s.from}</span> <Icon name="arrowRight" size={14} /> {s.to}</li>
                ))}
              </ul>
              <p className="muted small">Common substitutions, not a guarantee. Check labels, and the dish is checked again after you swap.</p>
              <button type="button" className="btn btn-ink btn-sm" onClick={useSwap}>Use this version</button>
            </section>
          )}
          {swapped && (
            <p className="de-swapped" role="status"><Icon name="check" size={16} /> Swapped {swapped}. Save the dish to keep it.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
