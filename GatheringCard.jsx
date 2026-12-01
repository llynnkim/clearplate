import { Photo } from './ui.jsx';
import { coverFor } from '../lib/photos.js';
import { AvatarStack, Icon, StatusPill } from './ui.jsx';
import { checkAll, planning, statusCounts } from '../lib/summary.js';
import { formatDate, formatTime, isPast } from '../lib/format.js';

export default function GatheringCard({ g }) {
  const counts = statusCounts(checkAll(g));
  const plan = planning(g);
  const flagged = counts.conflict.length + counts.confirm.length;
  const pct = plan.totalWant ? Math.min(100, Math.round((plan.total / plan.totalWant) * 100)) : 0;

  return (
    <a href={`#/g/${g.id}`} className="card gathering-card">
      <Photo photo={coverFor(g.name)} width={600} className="photo-sm" />
      <div className="gc-body">
        <div className="gc-tags">
          <span className={`type-tag ${g.kind === 'eatout' ? 'past' : ''}`}>{g.kind === 'eatout' ? 'Eat out' : 'Potluck'}</span>
          {g.kind === 'eatout' ? (
            <span className="status status-none"><span className="status-dot" aria-hidden="true">–</span>{g.needs.length} {g.needs.length === 1 ? 'need' : 'needs'} shared</span>
          ) : g.dishes.length > 0 && g.needs.length === 0 ? (
            <span className="status status-unchecked"><span className="status-dot" aria-hidden="true">·</span>No needs entered yet</span>
          ) : g.dishes.length === 0 ? (
            <span className="status status-none"><span className="status-dot" aria-hidden="true">–</span>No dishes yet</span>
          ) : counts.conflict.length ? (
            <span className="status status-conflict">
              <span className="status-dot" aria-hidden="true">!</span>
              {counts.conflict.length} potential {counts.conflict.length === 1 ? 'conflict' : 'conflicts'}
            </span>
          ) : flagged ? (
            <span className="status status-confirm">
              <span className="status-dot" aria-hidden="true">?</span>
              {flagged} {flagged === 1 ? 'dish needs' : 'dishes need'} a closer look
            </span>
          ) : (
            <StatusPill status="none" />
          )}
          {!g.isHost && <span className="type-tag past">Guest</span>}
          {isPast(g.date) && <span className="type-tag past">Past</span>}
        </div>
        <h3 className="gc-title">{g.name}</h3>
        <p className="gc-meta">
          {formatDate(g.date)} · {formatTime(g.time)} · {g.location}
        </p>
        {g.kind === 'eatout' ? (
          <p className="muted small">{g.restaurantIds.length} {g.restaurantIds.length === 1 ? 'restaurant' : 'restaurants'} shortlisted</p>
        ) : (
        <div className="gc-progress">
          <span className="bar"><span style={{ width: `${pct}%` }} /></span>
          <span className="muted small">
            {plan.total} of {plan.totalWant} dishes planned
          </span>
        </div>
        )}
      </div>
      <div className="gc-side">
        <AvatarStack g={g} size={30} />
        <span className="btn btn-outline btn-sm">Open</span>
      </div>
    </a>
  );
}
