// v2 dish status pill (Components iteration 2): names what was matched, e.g. "Contains peanut".
import { NEED_KINDS } from '../lib/matching.js';

const ORDER = ['allergy', 'intolerance', 'preference', 'dislike', 'crosscontact', 'other'];

/** Short text for a conflict, based on the most serious need it matched. */
export function conflictText(check) {
  const needs = [...new Map(check.conflicts.map((c) => [c.need.id, c.need])).values()].sort(
    (a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)
  );
  const top = needs[0];
  const label = top.label.toLowerCase();
  const text =
    top.kind === 'allergy' || top.kind === 'intolerance'
      ? `Contains ${label}`
      : top.kind === 'preference'
        ? `Not ${label}`
        : top.kind === 'dislike'
          ? `Has ${label}`
          : `Check ${label}`;
  return needs.length > 1 ? `${text} +${needs.length - 1}` : text;
}

export default function DishStatus({ check, hasNeeds }) {
  if (!hasNeeds) {
    return <span className="status status-unchecked"><span className="status-dot" aria-hidden="true">·</span>Not checked</span>;
  }
  if (check.status === 'conflict') {
    return <span className="status status-conflict" title="A listed ingredient matches something someone shared"><span className="status-dot" aria-hidden="true">!</span>{conflictText(check)}</span>;
  }
  if (check.status === 'confirm') {
    return <span className="status status-confirm"><span className="status-dot" aria-hidden="true">?</span>Needs confirmation</span>;
  }
  return <NoListedConflicts />;
}

/** "No listed conflicts", with a reminder (tooltip and screen readers) that it isn't a safety check. */
export function NoListedConflicts() {
  return (
    <span className="status status-none" title="None of the typed-in ingredients match a shared need. This is not a safety check.">
      <span className="status-dot" aria-hidden="true">–</span>No listed conflicts<span className="sr-only"> (not a safety check)</span>
    </span>
  );
}

export const kindWord = (kind) => (kind === 'preference' ? 'diet' : kind === 'other' ? 'note' : NEED_KINDS[kind]?.label.toLowerCase());
