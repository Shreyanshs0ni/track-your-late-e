// Core domain types for Track Your Late.

export type Category =
  | 'doctor'
  | 'restaurant'
  | 'transit'
  | 'queue'
  | 'oncall'
  | 'delivery'
  | 'dmv'
  | 'other';

export type TimerStatus = 'idle' | 'running' | 'paused';

export type UnitSystem = 'metric' | 'imperial';

/** A finished wait — the system of record (one row in SQLite `waits`). */
export interface WaitEvent {
  id: string;
  category: Category;
  title: string;
  startedAtWall: number; // epoch ms (wall clock, survives reboot)
  endedAtWall: number; // epoch ms
  durationMs: number; // active waiting only — EXCLUDES paused time
  pausedMs: number; // total time spent paused
  notes?: string;
  createdAt: number; // epoch ms (row insert time)
}

/** A wait that was stopped but not yet labeled/saved. */
export interface PendingStop {
  startedAtWall: number;
  endedAtWall: number;
  durationMs: number;
  pausedMs: number;
  category: Category | null;
  title: string;
}

/** Tiny, flat blob mirrored into shared storage for the native widgets (M3/M4). */
export interface WidgetSharedState {
  isActive: boolean;
  isPaused: boolean;
  startedAtWall: number; // original start — for the "waiting since" time-of-day label
  runStartWall: number | null; // anchor of the current running span — for live elapsed
  accumulatedMs: number; // banked active elapsed at last transition
  label: string;
}
// Widget live elapsed mirrors liveElapsedMs() exactly:
//   accumulatedMs + (isActive && !isPaused && runStartWall != null ? now - runStartWall : 0)

export interface Settings {
  reminderEnabled: boolean;
  reminderIntervalSec: number; // default 600 (10 min)
  notifyOnStart: boolean; // fire an immediate ping when a wait starts
  defaultCategory: Category;
  unitSystem: UnitSystem;
  haptics: boolean;
  schemaVersion: number;
}

export interface Insight {
  activityId: string;
  quantity: number;
  text: string; // "≈ 3 sitcom episodes 📺"
}
