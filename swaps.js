// ─────────────────────────────────────────────────────────────
// Ingredient swap suggestions ("Try a swap for Alex").
//
// A short, hand-written list of common substitutions. They're only
// suggestions: after a swap, the dish is checked again against everyone's
// needs, and the person cooking should still check labels. Swaps never make
// a dish "safe" — they just remove a listed match.
// ─────────────────────────────────────────────────────────────
import { findLibraryEntry, matchIngredient, normalize } from './matching.js';

// Keyed by the built-in need (see matching.js). Each entry: words in the
// ingredient → what to suggest instead.
const SWAPS = {
  dairy: [
    ['ricotta', 'Dairy-free ricotta'],
    ['mozzarella', 'Dairy-free mozzarella'],
    ['parmesan', 'Nutritional yeast'],
    ['cheddar', 'Dairy-free cheddar'],
    ['cheese', 'Dairy-free cheese'],
    ['butter', 'Olive oil'],
    ['buttermilk', 'Oat milk + lemon juice'],
    ['milk', 'Oat milk'],
    ['cream', 'Coconut cream'],
    ['yogurt', 'Dairy-free yogurt'],
    ['ghee', 'Olive oil'],
  ],
  peanut: [
    ['peanut butter', 'Sunflower seed butter'],
    ['peanut oil', 'Canola oil'],
    ['peanut sauce', 'Sunflower seed sauce'],
    ['peanut', 'Toasted pumpkin seeds'],
  ],
  'tree nut': [
    ['almond milk', 'Oat milk'],
    ['almond', 'Sunflower seeds'],
    ['walnut', 'Pumpkin seeds'],
    ['pecan', 'Pumpkin seeds'],
    ['cashew', 'Sunflower seeds'],
    ['pine nut', 'Sunflower seeds'],
  ],
  egg: [
    ['mayonnaise', 'Egg-free mayo'],
    ['mayo', 'Egg-free mayo'],
    ['egg', 'Flax egg (1 tbsp ground flax + 3 tbsp water)'],
  ],
  gluten: [
    ['soy sauce', 'Tamari (gluten-free)'],
    ['flour', 'Gluten-free flour blend'],
    ['breadcrumbs', 'Gluten-free breadcrumbs'],
    ['panko', 'Gluten-free panko'],
    ['bread', 'Gluten-free bread'],
    ['penne', 'Gluten-free penne'],
    ['spaghetti', 'Gluten-free spaghetti'],
    ['pasta', 'Gluten-free pasta'],
    ['tortilla', 'Corn tortilla'],
  ],
  vegetarian: [
    ['chicken stock', 'Vegetable stock'],
    ['beef stock', 'Vegetable stock'],
    ['stock', 'Vegetable stock'],
    ['gelatin', 'Agar agar'],
    ['bacon', 'Smoked mushrooms'],
    ['chicken', 'Chickpeas'],
    ['beef', 'Lentils'],
  ],
  vegan: [
    ['butter', 'Olive oil'],
    ['milk', 'Oat milk'],
    ['egg', 'Flax egg'],
    ['honey', 'Maple syrup'],
    ['chicken stock', 'Vegetable stock'],
  ],
};

function swapFor(ingredientName, need) {
  const key = need.kind === 'crosscontact' ? null : findLibraryEntry(need.label)?.key;
  const list = SWAPS[key];
  if (!list) return null;
  const text = normalize(ingredientName);
  for (const [word, replacement] of list) {
    if (new RegExp(`(^|[^a-z])${word}(s|es)?(?=$|[^a-z])`).test(text)) return replacement;
  }
  return null;
}

/**
 * For a dish and ONE person's conflicting needs, suggest swapping each matched
 * ingredient. Returns null unless every matched ingredient has a swap.
 * Result: { swaps: [{ from, to, ingredientId }], ingredients: newList }
 */
export function suggestSwaps(ingredients, needs) {
  const swaps = [];
  for (const ing of ingredients) {
    const matched = needs.filter((n) => matchIngredient(ing.name, n));
    if (!matched.length) continue;
    const to = swapFor(ing.name, matched[0]);
    if (!to) return null;
    // the replacement must not still match any of this person's needs
    if (needs.some((n) => matchIngredient(to, n))) return null;
    swaps.push({ from: ing.name, to, ingredientId: ing.id });
  }
  if (!swaps.length) return null;
  const byId = new Map(swaps.map((s) => [s.ingredientId, s.to]));
  return {
    swaps,
    ingredients: ingredients.map((i) => (byId.has(i.id) ? { ...i, name: byId.get(i.id), unsure: false } : i)),
  };
}
