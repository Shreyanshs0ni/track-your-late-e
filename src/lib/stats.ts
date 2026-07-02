import type { Category, WaitEvent } from '@/lib/types';
import { monthKey } from '@/lib/time';

export interface PeriodSummary {
  totalMs: number;
  count: number;
  avgMs: number;
  longestMs: number;
}

export function summarize(waits: WaitEvent[]): PeriodSummary {
  const count = waits.length;
  const totalMs = waits.reduce((a, w) => a + w.durationMs, 0);
  const longestMs = waits.reduce((a, w) => Math.max(a, w.durationMs), 0);
  return { totalMs, count, avgMs: count ? Math.round(totalMs / count) : 0, longestMs };
}

export function inMonth(waits: WaitEvent[], key: string): WaitEvent[] {
  return waits.filter((w) => monthKey(w.startedAtWall) === key);
}

export function lastNMonthKeys(n: number, fromEpoch = Date.now()): string[] {
  const base = new Date(fromEpoch);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(base.getFullYear(), base.getMonth() - i, 1);
    out.push(monthKey(x.getTime()));
  }
  return out;
}

export function monthlyTotals(
  waits: WaitEvent[],
  keys: string[],
): { key: string; ms: number; count: number }[] {
  const map = new Map<string, { ms: number; count: number }>();
  for (const w of waits) {
    const k = monthKey(w.startedAtWall);
    const e = map.get(k) ?? { ms: 0, count: 0 };
    e.ms += w.durationMs;
    e.count += 1;
    map.set(k, e);
  }
  return keys.map((k) => ({ key: k, ms: map.get(k)?.ms ?? 0, count: map.get(k)?.count ?? 0 }));
}

export function byCategory(
  waits: WaitEvent[],
): { category: Category; ms: number; count: number }[] {
  const map = new Map<Category, { ms: number; count: number }>();
  for (const w of waits) {
    const e = map.get(w.category) ?? { ms: 0, count: 0 };
    e.ms += w.durationMs;
    e.count += 1;
    map.set(w.category, e);
  }
  return [...map.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.ms - a.ms);
}
