import { ACTIVITIES, type Activity } from '@/constants/activities';
import type { Insight, UnitSystem } from '@/lib/types';

function copy(a: Activity, q: number): string {
  const noun = q === 1 ? a.singular : a.label;
  return `≈ ${q.toLocaleString()} ${noun} ${a.emoji}`.trim();
}

/**
 * All activity translations of a duration, filtered to the chosen unit system.
 * Activities that wouldn't reach even one unit are dropped (so a 30-second total
 * doesn't render a wall of misleading "1"s).
 */
export function insightsFor(durationMs: number, unit: UnitSystem): Insight[] {
  return ACTIVITIES.filter((a) => !a.unit || a.unit === unit)
    .map((a) => ({ a, q: Math.round(durationMs / a.unitMs) }))
    .filter(({ q }) => q >= 1)
    .map(({ a, q }) => ({ activityId: a.id, quantity: q, text: copy(a, q) }));
}

/**
 * Pick the single most relatable activity for a headline: the largest-unit
 * "count" activity that still yields a quantity >= 1 (so short waits read as
 * songs/coffees, long waits as movies). Falls back to the smallest unit.
 */
export function headlineInsight(durationMs: number): Insight {
  const counts = ACTIVITIES.filter((a) => a.kind === 'count');
  const byLargest = [...counts].sort((a, b) => b.unitMs - a.unitMs);
  const bySmallest = [...counts].sort((a, b) => a.unitMs - b.unitMs);
  const smallest = bySmallest[0];
  // Below the smallest unit, don't overstate it as "≈ 1 short video".
  if (durationMs < smallest.unitMs) {
    return { activityId: smallest.id, quantity: 0, text: 'a quick wait' };
  }
  const pick = byLargest.find((a) => durationMs / a.unitMs >= 1) ?? smallest;
  const q = Math.max(1, Math.round(durationMs / pick.unitMs));
  return { activityId: pick.id, quantity: q, text: copy(pick, q) };
}
