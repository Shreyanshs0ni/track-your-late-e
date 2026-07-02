import type { WidgetSharedState } from '@/lib/types';

// Pure, wall-clock-anchored timer transitions for the Android widget's headless
// task — a 1:1 mirror of the iOS Swift App Intents and the Zustand store's
// start/pause/resume/stop. No I/O, so trivially testable.

export const DEFAULT_STATE: WidgetSharedState = {
  isActive: false,
  isPaused: false,
  startedAtWall: 0,
  runStartWall: null,
  accumulatedMs: 0,
  label: 'Waiting',
};

/** Banked active elapsed at `now` — mirrors liveElapsedMs() in lib/time.ts. */
export function elapsedAt(s: WidgetSharedState, now: number): number {
  const running = s.isActive && !s.isPaused && s.runStartWall != null;
  return s.accumulatedMs + (running ? Math.max(0, now - (s.runStartWall as number)) : 0);
}

export function applyStart(s: WidgetSharedState, now: number): WidgetSharedState {
  return {
    ...s,
    isActive: true,
    isPaused: false,
    startedAtWall: now,
    runStartWall: now,
    accumulatedMs: 0,
  };
}

export function applyPause(s: WidgetSharedState, now: number): WidgetSharedState {
  if (!s.isActive || s.isPaused) return s;
  return { ...s, isPaused: true, accumulatedMs: elapsedAt(s, now), runStartWall: null };
}

export function applyResume(s: WidgetSharedState, now: number): WidgetSharedState {
  if (!s.isActive || !s.isPaused) return s;
  return { ...s, isPaused: false, runStartWall: now };
}

/** Stop: snapshot total active elapsed, return to idle. Caller writes pendingStop. */
export function applyStop(
  s: WidgetSharedState,
  now: number,
): { next: WidgetSharedState; stoppedMs: number } {
  return { next: { ...DEFAULT_STATE }, stoppedMs: elapsedAt(s, now) };
}
