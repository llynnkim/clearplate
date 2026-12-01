import { checkDish } from './matching.js';
import { CATEGORIES } from './format.js';

/** Check every dish in a gathering against its needs (or a subset). */
export function checkAll(g, needs = g.needs) {
  return g.dishes.map((dish) => ({ dish, check: checkDish(dish, needs) }));
}

export function statusCounts(checks) {
  const c = { unchecked: [], none: [], confirm: [], conflict: [] };
  checks.forEach((x) => c[x.check.status].push(x));
  return c;
}

/** Planned slots vs. dishes per category. */
export function planning(g) {
  const slots = g.slots || {};
  const rows = CATEGORIES.map((cat) => {
    const have = g.dishes.filter((d) => d.category === cat.key).length;
    const want = slots[cat.key] || 0;
    return { ...cat, have, want, open: Math.max(0, want - have) };
  });
  const totalWant = rows.reduce((n, r) => n + r.want, 0);
  const claimed = g.dishes.filter((d) => d.bringerId).length;
  const open = rows.reduce((n, r) => n + r.open, 0);
  return { rows, totalWant, claimed, total: g.dishes.length, open };
}
