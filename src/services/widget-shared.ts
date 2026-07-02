import type { WidgetSharedState } from '@/lib/types';

// Platform-agnostic widget contract shared by the iOS bridge (widget-bridge.ts)
// and the Android bridge (widget-bridge.android.tsx). No native imports here, so
// both platforms can import it safely.

export interface WidgetSyncInput {
  status: string;
  originStartWall: number | null;
  runStartWall: number | null;
  accumulatedMs: number;
  draftCategory: string | null;
  draftTitle: string;
}

export interface WidgetPendingStop {
  durationMs: number;
  startedAtWall: number;
  endedAtWall: number;
}

export function toSharedState(s: WidgetSyncInput): WidgetSharedState {
  return {
    isActive: s.status !== 'idle',
    isPaused: s.status === 'paused',
    startedAtWall: s.originStartWall ?? 0,
    runStartWall: s.runStartWall,
    accumulatedMs: s.accumulatedMs,
    label: s.draftTitle || s.draftCategory || 'Waiting',
  };
}
