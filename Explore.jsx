import { useMemo, useState } from 'react';
import { AvatarStack, Icon, SampleBadge } from '../components/ui.jsx';
import RestaurantCard from '../components/RestaurantCard.jsx';
import { CUISINES, RESTAURANTS, checkRestaurant } from '../lib/restaurants.js';
import { normalize } from '../lib/matching.js';
import { isPast } from '../lib/format.js';
import { go } from '../lib/router.js';

/** Which gathering to check restaurants against. Prefers eat-out gatherings, then upcoming ones. */
export function useCheckingGathering(state, gid) {
  const options = [...state.gatherings].sort((a, b) => {
    const score = (g) => (g.kind === 'eatout' ? 0 : 1) + (isPast(g.date) ? 2 : 0);
    return score(a) - score(b) || `${a.date}`.localeCompare(`${b.date}`);
  });
  const g = options.find((x) => x.id === gid) || options[0] || null;
  return { g, options };
}

export function CheckingPicker({ g, options, onPick }) {
  if (!options.length) return null;
  return (
    <label className="checking-pill">
      {g && <AvatarStack g={g} max={3} size={26} />}
      <span className="sr-only">Check menus against</span>
      <select value={g?.id || ''} onChange={(e) => onPick(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>Checking for {o.name}</option>
        ))}
      </select>
      <Icon name="chevronRight" size={14} className="rot90" />
    </label>
  );
}

const SORTS = {
  fit: 'Best fit for group',
  rating: 'Highest rated',
  price: 'Lowest price',
};

export default function Explore({ state, gid }) {
  const { g, options } = useCheckingGathering(state, gid);
  const [q, setQ] = useState('');
  const [cuisine, setCuisine] = useState('All');
  const [sort, setSort] = useState('fit');

  const list = useMemo(() => {
    const query = normalize(q);
    let rows = RESTAURANTS.filter((r) => cuisine === 'All' || r.tags.includes(cuisine) || r.cuisine === cuisine);
    if (query) {
      rows = rows.filter((r) =>
        normalize([r.name, r.cuisine, r.area, ...r.menu.map((m) => `${m.name} ${m.ingredients.join(' ')}`)].join(' ')).includes(query)
      );
    }
    const withCounts = rows.map((r) => ({ r, c: g ? checkRestaurant(r, g.needs) : null }));
    withCounts.sort((a, b) => {
      if (sort === 'rating') return (b.r.rating || 0) - (a.r.rating || 0);
      if (sort === 'price') return a.r.price.length - b.r.price.length;
      if (!a.c) return 0;
      return a.c.conflict / a.c.total - b.c.conflict / b.c.total || a.c.confirm / a.c.total - b.c.confirm / b.c.total;
    });
    return withCounts.map((x) => x.r);
  }, [q, cuisine, sort, g]);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="h1">Explore <em className="accent">restaurants</em></h1>
        <p className="lede">Find somewhere everyone can enjoy.</p>
      </header>

      <div className="explore-bar">
        <label className="search-box">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search restaurants, dishes or cuisines" aria-label="Search restaurants" />
        </label>
        <span className="loc-pill"><Icon name="pin" size={16} /> Pittsburgh · sample area</span>
        <CheckingPicker g={g} options={options} onPick={(id) => go(`/explore/${id}`)} />
      </div>

      <div className="filter-chips wrap">
        {['All', ...CUISINES].map((c) => (
          <button key={c} type="button" className={`chip ${cuisine === c ? 'on' : ''}`} onClick={() => setCuisine(c)}>{c}</button>
        ))}
      </div>

      <div className="sample-banner">
        <SampleBadge />
        <span>Restaurants, menus and ingredients here are made-up placeholders — not from or verified by any restaurant. Always confirm with staff.</span>
      </div>

      {!g && (
        <div className="notice">
          <Icon name="info" size={16} />
          <span>Create or join a gathering to check these menus against your group’s shared needs.</span>
        </div>
      )}

      <div className="section-head">
        <h2 className="h3">{list.length} {list.length === 1 ? 'place' : 'places'}{cuisine !== 'All' ? ` · ${cuisine}` : ''}</h2>
        <label className="sort-pick">
          Sort:
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>

      {list.length ? (
        <div className="restaurant-grid">
          {list.map((r) => <RestaurantCard key={r.id} r={r} g={g} />)}
        </div>
      ) : (
        <p className="muted">No sample restaurants match that search.</p>
      )}
    </div>
  );
}
