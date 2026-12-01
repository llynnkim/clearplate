import { Icon, SampleBadge } from './ui.jsx';
import { checkRestaurant } from '../lib/restaurants.js';
import { toggleSavedRestaurant, useStore } from '../lib/store.js';

/** A sample restaurant, checked against gathering `g`'s shared needs (if given). */
export default function RestaurantCard({ r, g, compact }) {
  const state = useStore();
  const saved = state.savedRestaurants.includes(r.id);
  const counts = g ? checkRestaurant(r, g.needs) : null;
  const href = `#/r/${r.id}${g ? `/${g.id}` : ''}`;
  const pct = (n) => `${counts.total ? (n / counts.total) * 100 : 0}%`;

  const heart = (
    <button
      type="button"
      className={`heart ${saved ? 'on' : ''}`}
      aria-pressed={saved}
      aria-label={saved ? `Unsave ${r.name}` : `Save ${r.name}`}
      onClick={(e) => {
        e.preventDefault();
        toggleSavedRestaurant(r.id).catch(() => {});
      }}
    >
      <Icon name="heart" size={18} />
    </button>
  );

  return (
    <a href={href} className={`card restaurant-card ${compact ? 'compact' : ''}`}>
      {!compact && (
        <div className="photo-ph rc-photo" aria-hidden="true">
          <SampleBadge />
          <Icon name="camera" />
          <span>Photo: {r.name}</span>
        </div>
      )}
      {!compact && heart}
      <div className="rc-body">
        <div className="rc-title">
          <h3>{r.name}</h3>
          {compact ? heart : <span className="muted">{r.price}</span>}
        </div>
        <p className="muted small">
          {r.cuisine} · {r.area} {r.rating ? <>· ★ {r.rating} ({r.reviews})</> : '· No rating yet'}
        </p>
        {!compact && <p className="small">Menu: {r.menu.slice(0, 3).map((m) => m.name).join(', ')}</p>}
        {counts && (
          <div className="rc-check">
            <p className="small muted">
              {g.needs.length ? `For ${g.name} · ${counts.total} menu items` : `${g.name}: nobody has shared a need yet`}
            </p>
            {g.needs.length > 0 && (
              <>
                <span className="fit-bar" aria-hidden="true">
                  <span className="fit-none" style={{ width: pct(counts.none) }} />
                  <span className="fit-confirm" style={{ width: pct(counts.confirm) }} />
                  <span className="fit-conflict" style={{ width: pct(counts.conflict) }} />
                </span>
                <p className="small rc-counts">
                  <span>{counts.none} no listed conflicts</span>
                  <span>{counts.confirm} need confirmation</span>
                  <span>{counts.conflict} potential {counts.conflict === 1 ? 'conflict' : 'conflicts'}</span>
                </p>
              </>
            )}
          </div>
        )}
        {compact && <SampleBadge />}
      </div>
    </a>
  );
}
