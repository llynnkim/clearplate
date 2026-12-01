// Shared pieces for the Recipes pages.
import { useState } from 'react';
import { Avatar, avatarTone, Icon } from './ui.jsx';
import { conflictText, NoListedConflicts } from './DishStatus.jsx';
import { isPast } from '../lib/format.js';

const KEY = 'clearplate:recipeFor';

/** Gatherings you can check recipes against: upcoming ones, potlucks first. */
export function contextOptions(state) {
  return state.gatherings
    .filter((g) => !isPast(g.date))
    .sort((a, b) => (a.kind === 'eatout') - (b.kind === 'eatout') || String(a.date).localeCompare(String(b.date)));
}

/**
 * Which gathering's shared needs to check recipes against.
 * '' = just your own saved needs. Remembered on this device only.
 */
/** Open Recipes with this gathering picked (used by "Browse sample recipes" on Add a dish). */
export function pickRecipeContext(gid) {
  try {
    localStorage.setItem(KEY, gid);
  } catch {
    /* ignore */
  }
}

export function useRecipeContext(state) {
  const options = contextOptions(state);
  const [picked, setPicked] = useState(() => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  });
  // Default: your next potluck; fall back to "just me" if it's gone.
  const gid = picked === '' ? '' : options.some((g) => g.id === picked) ? picked : options.find((g) => g.kind !== 'eatout')?.id || options[0]?.id || '';
  const g = options.find((x) => x.id === gid) || null;
  const set = (id) => {
    setPicked(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* ignore */
    }
  };
  const needs = g ? g.needs : state.profileNeeds.map((n) => ({ ...n, personId: state.me.id }));
  return { g, gid, set, options, needs };
}

export function ContextPicker({ ctx, dark }) {
  const others = ctx.g ? ctx.g.people.slice(0, 4) : [];
  return (
    <label className={`rc-context ${dark ? 'dark' : ''}`}>
      {others.length > 0 && (
        <span className="avatar-stack" aria-hidden="true">
          {others.map((p) => <Avatar key={p.id} name={p.name} tone={avatarTone(ctx.g, p.id)} size={26} />)}
        </span>
      )}
      <span className="rc-context-text">{ctx.g ? `For ${ctx.g.name}` : 'For my saved needs'}</span>
      <Icon name="chevronRight" size={16} className="rc-context-chev" />
      <select value={ctx.gid} onChange={(e) => ctx.set(e.target.value)} aria-label="Check recipes against">
        {ctx.options.map((g) => (
          <option key={g.id} value={g.id}>{g.name}{g.kind === 'eatout' ? ' (eat out)' : ''}</option>
        ))}
        <option value="">Just my saved needs</option>
      </select>
    </label>
  );
}

/** Status pill for a recipe. Never says "safe". */
export function RecipeStatus({ check, hasNeeds }) {
  if (!hasNeeds) return <span className="status status-unchecked"><span className="status-dot" aria-hidden="true">·</span>Not checked</span>;
  if (check.status === 'conflict') return <span className="status status-conflict"><span className="status-dot" aria-hidden="true">!</span>{conflictText(check)}</span>;
  if (check.status === 'confirm') {
    const first = check.vague[0]?.ingredientName;
    return <span className="status status-confirm"><span className="status-dot" aria-hidden="true">?</span>{first ? `Check the ${first}` : 'Needs confirmation'}</span>;
  }
  return <NoListedConflicts />;
}

export const CATEGORY_LABEL = { main: 'Main', side: 'Side', dessert: 'Dessert', drink: 'Drink' };
export const minutesText = (m) => (m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
