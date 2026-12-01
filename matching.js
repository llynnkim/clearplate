// ─────────────────────────────────────────────────────────────
// ClearPlate matching
//
// Compares the ingredients people TYPED IN against the dietary
// needs people ENTERED. That's all it can do. It can't see hidden
// ingredients, brands, preparation, or cross-contact, so it never
// says a dish is "safe". The three possible results are:
//
//   "conflict" → Potential conflict: a listed ingredient matches a need
//   "confirm"  → Needs confirmation: ingredients missing or vague
//   "none"     → No listed conflicts: nothing *listed* matches
//   "unchecked"→ Not checked: no needs entered, so nothing was compared
// ─────────────────────────────────────────────────────────────

export const NEED_KINDS = {
  allergy: { label: 'Allergy', group: 'Allergies', blurb: 'Strongest flag. Even small amounts matter.' },
  intolerance: { label: 'Intolerance', group: 'Intolerances', blurb: 'Check with the person — tolerance varies.' },
  preference: { label: 'Preference', group: 'Preferences', blurb: 'A choice. Offer an option that works.' },
  dislike: { label: 'Dislike', group: 'Dislikes', blurb: 'Not a safety issue — just something they’d rather skip.' },
  crosscontact: { label: 'Cross-contact', group: 'Cross-contact', blurb: 'About prep and equipment. Ingredient lists can’t show this.' },
  other: { label: 'Something else', group: 'Notes for the host', blurb: 'Anything that doesn’t fit a box (e.g. celiac, diabetes, pregnancy, sobriety). Shared as a note; dishes aren’t checked against it.' },
};

// Built-in word lists. `aliases` are names a person might type for the
// need; `terms` are ingredient words that should raise a flag;
// `except` are phrases that contain a term but aren't that thing
// (e.g. "peanut butter" isn't dairy butter).
const NEED_LIBRARY = [
  {
    key: 'peanut',
    aliases: ['peanut', 'peanuts', 'groundnut'],
    terms: ['peanut', 'groundnut', 'satay', 'arachis', 'monkey nut', 'goober'],
  },
  {
    key: 'tree nut',
    aliases: ['tree nut', 'tree nuts', 'nut', 'nuts'],
    terms: ['nut', 'almond', 'cashew', 'walnut', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'pine nut', 'praline', 'marzipan', 'nutella', 'frangipane'],
  },
  {
    key: 'dairy',
    aliases: ['dairy', 'milk', 'lactose', 'cheese'],
    terms: ['milk', 'cheese', 'butter', 'cream', 'yogurt', 'yoghurt', 'ghee', 'whey', 'casein', 'lactose', 'ricotta', 'mozzarella', 'parmesan', 'parmigiano', 'cheddar', 'feta', 'mascarpone', 'paneer', 'buttermilk', 'custard', 'kefir', 'brie', 'halloumi', 'gouda', 'burrata', 'creme fraiche', 'queso'],
    except: ['peanut butter', 'almond butter', 'cashew butter', 'nut butter', 'seed butter', 'sunflower seed butter', 'butter beans', 'apple butter', 'cocoa butter', 'coconut milk', 'coconut cream', 'oat milk', 'almond milk', 'soy milk', 'rice milk', 'cream of tartar'],
  },
  {
    key: 'egg',
    aliases: ['egg', 'eggs'],
    terms: ['egg', 'mayonnaise', 'mayo', 'meringue', 'aioli', 'albumen'],
  },
  {
    key: 'shellfish',
    aliases: ['shellfish', 'crustacean', 'crustaceans', 'seafood'],
    terms: ['shellfish', 'shrimp', 'prawn', 'crab', 'lobster', 'crawfish', 'crayfish', 'langoustine', 'scallop', 'clam', 'mussel', 'oyster', 'shrimp paste', 'oyster sauce'],
  },
  {
    key: 'fish',
    aliases: ['fish'],
    terms: ['fish', 'salmon', 'tuna', 'cod', 'anchovy', 'anchovies', 'sardine', 'tilapia', 'trout', 'halibut', 'mackerel', 'fish sauce', 'worcestershire', 'bonito', 'dashi'],
  },
  {
    key: 'gluten',
    aliases: ['gluten', 'wheat', 'celiac', 'coeliac'],
    terms: ['wheat', 'flour', 'gluten', 'barley', 'rye', 'malt', 'semolina', 'couscous', 'bulgur', 'farro', 'spelt', 'seitan', 'bread', 'breadcrumbs', 'panko', 'pasta', 'penne', 'spaghetti', 'macaroni', 'pizza dough', 'tortilla', 'soy sauce', 'beer', 'crackers', 'udon', 'pita', 'flatbread', 'naan', 'bun', 'croutons', 'phyllo', 'filo', 'orzo', 'ramen', 'pastry', 'manakish', 'baklava', 'cake', 'cookie', 'dumpling', 'wrap'],
    except: ['rice flour', 'almond flour', 'coconut flour', 'corn tortilla', 'chickpea flour'],
  },
  {
    key: 'soy',
    aliases: ['soy', 'soya', 'soybean'],
    terms: ['soy', 'soya', 'tofu', 'edamame', 'tempeh', 'miso', 'tamari', 'soybean'],
  },
  {
    key: 'sesame',
    aliases: ['sesame'],
    terms: ['sesame', 'tahini', 'hummus', 'halva', 'zaatar', "za'atar", 'furikake'],
  },
  {
    key: 'vegetarian',
    aliases: ['vegetarian', 'no meat', 'meat'],
    terms: ['meat', 'beef', 'pork', 'chicken', 'turkey', 'lamb', 'bacon', 'ham', 'sausage', 'pepperoni', 'prosciutto', 'salami', 'chorizo', 'pancetta', 'veal', 'duck', 'fish', 'salmon', 'tuna', 'shrimp', 'anchovy', 'anchovies', 'gelatin', 'gelatine', 'lard', 'stock', 'bone broth', 'fish sauce', 'worcestershire'],
    except: ['vegetable stock', 'veggie stock', 'mushroom stock'],
  },
  {
    key: 'vegan',
    aliases: ['vegan', 'plant based', 'plant-based'],
    terms: ['meat', 'beef', 'pork', 'chicken', 'turkey', 'lamb', 'bacon', 'ham', 'sausage', 'fish', 'shrimp', 'anchovy', 'anchovies', 'fish sauce', 'worcestershire', 'gelatin', 'lard', 'stock', 'milk', 'cheese', 'butter', 'cream', 'yogurt', 'ghee', 'whey', 'egg', 'mayonnaise', 'honey', 'ricotta', 'mozzarella', 'parmesan', 'feta', 'cheddar', 'halloumi', 'paneer', 'mascarpone'],
    except: ['vegetable stock', 'veggie stock', 'mushroom stock', 'peanut butter', 'almond butter', 'cashew butter', 'sunflower seed butter', 'cocoa butter', 'coconut milk', 'coconut cream', 'oat milk', 'almond milk', 'soy milk', 'rice milk', 'cream of tartar', 'butter beans'],
  },
  {
    key: 'pork',
    aliases: ['pork', 'no pork'],
    terms: ['pork', 'bacon', 'ham', 'prosciutto', 'pepperoni', 'salami', 'chorizo', 'pancetta', 'lard', 'gelatin', 'sausage'],
  },
  {
    key: 'pescatarian',
    aliases: ['pescatarian', 'pescetarian'],
    terms: ['meat', 'beef', 'pork', 'chicken', 'turkey', 'lamb', 'bacon', 'ham', 'sausage', 'pepperoni', 'prosciutto', 'salami', 'chorizo', 'pancetta', 'veal', 'duck', 'kofta', 'gelatin', 'lard', 'chicken stock', 'beef stock', 'bone broth'],
  },
  {
    key: 'halal',
    aliases: ['halal'],
    terms: ['pork', 'bacon', 'ham', 'prosciutto', 'pepperoni', 'salami', 'chorizo', 'pancetta', 'lard', 'gelatin', 'wine', 'beer', 'rum', 'mirin', 'sake', 'alcohol', 'liqueur'],
  },
  {
    key: 'kosher',
    aliases: ['kosher'],
    terms: ['pork', 'bacon', 'ham', 'prosciutto', 'pepperoni', 'lard', 'shellfish', 'shrimp', 'prawn', 'crab', 'lobster', 'clam', 'mussel', 'oyster', 'scallop', 'squid', 'octopus'],
  },
  {
    key: 'alcohol',
    aliases: ['alcohol', 'no alcohol', 'sober'],
    terms: ['wine', 'beer', 'rum', 'vodka', 'whiskey', 'whisky', 'bourbon', 'brandy', 'sake', 'mirin', 'liqueur', 'tequila', 'gin', 'cider', 'alcohol'],
  },
];

// Ingredients that are really several ingredients in one. If one of these
// is listed, the dish "Needs confirmation" (unless it already conflicts).
const VAGUE_INGREDIENTS = [
  { term: 'pesto', hint: 'Pesto often contains cheese and nuts — ask whoever is bringing it to list the brand or ingredients.' },
  { term: 'curry paste', hint: 'Curry pastes can contain shrimp paste, fish sauce or nuts.' },
  { term: 'curry powder', hint: 'Some curry blends and pastes contain shrimp, fish or nuts. Check the label.' },
  { term: 'chocolate', hint: 'Chocolate can contain milk or nuts, or be made alongside them. Check the label.' },
  { term: 'fish sauce', hint: 'Some fish sauces contain shellfish.' },
  { term: 'spice blend', hint: 'Spice blends can include hidden ingredients.' },
  { term: 'spice mix', hint: 'Spice mixes can include hidden ingredients.' },
  { term: 'seasoning', hint: 'Seasoning mixes can include hidden ingredients.' },
  { term: 'bouillon', hint: 'Bouillon can contain dairy, gluten or meat.' },
  { term: 'dressing', hint: 'Dressings often contain dairy, egg or nuts.' },
  { term: 'gravy', hint: 'Gravy often contains flour, meat stock or dairy.' },
  { term: 'frosting', hint: 'Frosting often contains dairy and egg.' },
  { term: 'marinade', hint: 'Marinades can contain soy, fish sauce or nuts.' },
  { term: 'store bought', hint: 'Store-bought items can have more ingredients than listed — check the label.' },
  { term: 'premade', hint: 'Premade items can have more ingredients than listed — check the label.' },
  { term: 'pre made', hint: 'Premade items can have more ingredients than listed — check the label.' },
  { term: 'brand not listed', hint: 'The brand isn’t listed, so the full ingredients aren’t known.' },
];

// ── text helpers ──────────────────────────────────────────────

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // é → e
    .replace(/[-_/]/g, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Whole-word match that also accepts simple plurals:
// "egg" matches "eggs" but not "eggplant"; "nut" doesn't match "nutmeg".
function termRegex(term) {
  const t = escapeRegex(normalize(term)).replace(/ /g, '\\s+');
  return new RegExp(`(^|[^a-z])${t}(s|es)?(?=$|[^a-z])`);
}

function removePhrases(text, phrases) {
  let out = ` ${text} `;
  for (const p of phrases) {
    out = out.replace(new RegExp(`(^|[^a-z])${escapeRegex(normalize(p)).replace(/ /g, '\\s+')}(s|es)?(?=$|[^a-z])`, 'g'), '$1 ');
  }
  return out.trim();
}

// "Peanut allergy" / "Gluten-free" / "No dairy" → "peanut" / "gluten" / "dairy"
function coreOfLabel(label) {
  return normalize(label)
    .replace(/\b(allergy|allergic|allergies|intolerance|intolerant|sensitivity|preference|diet|free|avoid|avoids|no)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findLibraryEntry(label) {
  const core = coreOfLabel(label);
  const full = normalize(label);
  return NEED_LIBRARY.find((e) => e.aliases.includes(core) || e.aliases.includes(full)) || null;
}

/** Suggestions shown when typing a need. */
export const COMMON_NEEDS = [
  { label: 'Peanut', kind: 'allergy' },
  { label: 'Tree nut', kind: 'allergy' },
  { label: 'Shellfish', kind: 'allergy' },
  { label: 'Fish', kind: 'allergy' },
  { label: 'Egg', kind: 'allergy' },
  { label: 'Sesame', kind: 'allergy' },
  { label: 'Soy', kind: 'allergy' },
  { label: 'Dairy', kind: 'intolerance' },
  { label: 'Gluten', kind: 'intolerance' },
  { label: 'Vegetarian', kind: 'preference' },
  { label: 'Vegan', kind: 'preference' },
  { label: 'No pork', kind: 'preference' },
  { label: 'Halal', kind: 'preference' },
  { label: 'Kosher', kind: 'preference' },
  { label: 'Mushrooms', kind: 'dislike' },
  { label: 'Shared fryers', kind: 'crosscontact' },
];

/**
 * The exact words ClearPlate looks for, for one need.
 * Cross-contact needs only use the words the user added, because
 * cross-contact is about preparation, not ingredients.
 */
export function termsForNeed(need) {
  const extra = (need.watchFor || []).map(normalize).filter(Boolean);
  // "Something else" is a note for the host; it's never matched against ingredients.
  if (need.kind === 'other') return { terms: [], except: [], builtIn: false };
  if (need.kind === 'crosscontact') {
    return { terms: unique(extra), except: [], builtIn: false };
  }
  const entry = findLibraryEntry(need.label);
  if (entry) {
    return { terms: unique([...entry.terms, ...extra]), except: entry.except || [], builtIn: true };
  }
  const core = coreOfLabel(need.label) || normalize(need.label);
  // Typed words: also match the singular ("Mushrooms" → "mushroom").
  const typed = [core, ...extra].filter(Boolean);
  const singular = typed.filter((t) => t.length > 3 && t.endsWith('s') && !t.endsWith('ss')).map((t) => t.slice(0, -1));
  return { terms: unique([...typed, ...singular]), except: [], builtIn: false };
}

function unique(arr) {
  return [...new Set(arr.map(normalize).filter(Boolean))];
}

/** Which terms (if any) of one need match one ingredient name. */
// "dairy-free ricotta", "gluten free flour", "egg-free mayo", "vegan butter" don't count for that need.
function freeFromPhrases(need) {
  const entry = need.kind === 'crosscontact' ? null : findLibraryEntry(need.label);
  const names = entry ? [entry.key, ...entry.aliases] : [coreOfLabel(need.label) || normalize(need.label)];
  const out = [];
  for (const n of names.filter(Boolean)) out.push(`${n} free`);
  if (entry && ['dairy', 'egg', 'vegetarian', 'vegan'].includes(entry.key)) out.push('vegan', 'plant based');
  if (entry && entry.key === 'vegan') out.push('dairy free', 'egg free');
  return out;
}

export function matchIngredient(ingredientName, need) {
  const { terms, except } = termsForNeed(need);
  let base = normalize(ingredientName);
  for (const phrase of freeFromPhrases(need)) {
    if (base.includes(phrase)) return null; // labeled free of it (still worth checking the label!)
  }
  const text = removePhrases(base, except);
  if (!text) return null;
  for (const term of terms) {
    if (termRegex(term).test(text)) return term;
  }
  return null;
}

export function vagueHint(ingredient) {
  if (ingredient.unsure) return 'Marked “not sure what’s in it.”';
  const raw = String(ingredient.name || '');
  if (raw.includes('?')) return 'Marked with a question mark.';
  const text = normalize(raw);
  for (const v of VAGUE_INGREDIENTS) {
    if (termRegex(v.term).test(text)) return v.hint;
  }
  return null;
}

/**
 * Check one dish against a list of needs.
 * Returns { status, conflicts, vague, reason }.
 */
export function checkDish(dish, needs) {
  const ingredients = dish.ingredients || [];
  const conflicts = [];
  // Dislikes are foods someone skips by choice. They're listed, but never
  // count as a warning or change the dish's status.
  const dislikes = [];
  for (const ing of ingredients) {
    for (const need of needs) {
      const term = matchIngredient(ing.name, need);
      if (term) (need.kind === 'dislike' ? dislikes : conflicts).push({ ingredientId: ing.id, ingredientName: ing.name, need, term });
    }
  }
  const vague = ingredients
    .map((ing) => ({ ingredientId: ing.id, ingredientName: ing.name, hint: vagueHint(ing) }))
    .filter((v) => v.hint);

  if (!needs.length) {
    return { status: 'unchecked', conflicts: [], dislikes: [], vague, reason: 'No dietary needs entered yet, so this dish hasn’t been checked.' };
  }
  let status = 'none';
  let reason = 'None of the typed-in ingredients match a shared need. Not a safety check: labels, hidden ingredients, prep and cross-contact aren’t checked.';
  if (conflicts.length) {
    status = 'conflict';
    reason = 'Contains a reported restricted ingredient.';
  } else if (ingredients.length === 0) {
    status = 'confirm';
    reason = 'No ingredients listed yet.';
  } else if (vague.length) {
    status = 'confirm';
    reason = `${vague.map((v) => v.ingredientName).join(', ')}: ingredients not fully listed.`;
  }
  return { status, conflicts, dislikes, vague, reason };
}

/** One sentence used wherever a check result is shown. */
export const CHECK_LIMITS =
  'ClearPlate only checks the ingredients people typed in against the needs shared here. It can’t read labels or see hidden ingredients, how the dish was made, or cross-contact.';

export const STATUS_LABELS = {
  unchecked: 'Not checked',
  none: 'No listed conflicts',
  confirm: 'Needs confirmation',
  conflict: 'Potential conflict',
};
