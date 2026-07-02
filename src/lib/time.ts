// Time formatting + the single source of truth for elapsed math.
// The timer's truth is ALWAYS recomputed from wall-clock anchors — never a
// running setInterval — so it survives backgrounding, app kill, and reboot.

export function liveElapsedMs(
  s: { status: string; accumulatedMs: number; runStartWall: number | null },
  now: number,
): number {
  const running = s.status === 'running' && s.runStartWall != null;
  return s.accumulatedMs + (running ? Math.max(0, now - (s.runStartWall as number)) : 0);
}

/** "MM:SS" or "H:MM:SS" — for the big live clock. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "47 min", "1h 23m", "12s" — for compact summaries. */
export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.round(totalSec / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const rm = totalMin % 60;
  return rm ? `${h}h ${rm}m` : `${h}h`;
}

export function formatTimeOfDay(epoch: number): string {
  return new Date(epoch).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function monthKey(epoch: number): string {
  const d = new Date(epoch);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function monthShort(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
}

export function dayKey(epoch: number): string {
  const d = new Date(epoch);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export function dayLabel(epoch: number): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(epoch) === dayKey(today.getTime())) return 'Today';
  if (dayKey(epoch) === dayKey(yesterday.getTime())) return 'Yesterday';
  return new Date(epoch).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}
