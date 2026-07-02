import { ExtensionStorage } from '@bacons/apple-targets';
import { Platform } from 'react-native';

import type { WidgetSharedState } from '@/lib/types';
import {
  toSharedState,
  type WidgetPendingStop,
  type WidgetSyncInput,
} from './widget-shared';

// iOS / default implementation of the widget bridge. (Android uses
// widget-bridge.android.tsx, which Metro resolves automatically.)
//
// Mirrors the active-timer blob into the App Group UserDefaults via
// ExtensionStorage, then reloads the WidgetKit timeline. Keys + 0/1 boolean
// encoding MUST match targets/widget/_shared/SharedState.swift. ExtensionStorage
// safely no-ops in Expo Go (the native module is absent).

export { toSharedState };
export type { WidgetPendingStop, WidgetSyncInput };

const APP_GROUP = 'group.com.trackyourlate.app';
const WIDGET_KIND = 'TrackYourLateWidget'; // == TrackYourLateWidget.kind in Swift

const storage = Platform.OS === 'ios' ? new ExtensionStorage(APP_GROUP) : null;

export function syncWidget(s: WidgetSyncInput): void {
  const shared = toSharedState(s);
  if (!storage) {
    if (__DEV__) console.log('[widget] (no-op on this platform) →', shared);
    return;
  }
  // .set() dispatches by JS type; there is NO boolean path — encode as 0/1.
  // null runStartWall is stored as -1 (matches SharedState.swift).
  storage.set('isActive', shared.isActive ? 1 : 0);
  storage.set('isPaused', shared.isPaused ? 1 : 0);
  storage.set('startedAtWall', shared.startedAtWall);
  storage.set('runStartWall', shared.runStartWall ?? -1);
  storage.set('accumulatedMs', shared.accumulatedMs);
  storage.set('label', shared.label);
  ExtensionStorage.reloadWidget(WIDGET_KIND);
}

// ExtensionStorage.get() always returns string | null.
function num(key: string): number | null {
  if (!storage) return null;
  const v = storage.get(key);
  return v == null ? null : Number(v);
}

export function readWidgetState(): WidgetSharedState | null {
  if (!storage) return null;
  if (storage.get('isActive') == null) return null; // nothing written yet
  const run = num('runStartWall');
  return {
    isActive: num('isActive') === 1,
    isPaused: num('isPaused') === 1,
    startedAtWall: num('startedAtWall') ?? 0,
    runStartWall: run != null && run > 0 ? run : null,
    accumulatedMs: num('accumulatedMs') ?? 0,
    label: storage.get('label') ?? 'Waiting',
  };
}

export function readPendingStop(): WidgetPendingStop | null {
  if (!storage) return null;
  if (num('pendingStop') !== 1) return null;
  const endedAtWall = num('pendingStopEndedAt') ?? Date.now();
  const durationMs = Math.max(0, num('pendingStopMs') ?? 0);
  const startedAtWall = num('pendingStopStartedAt') || endedAtWall - durationMs;
  return { durationMs, startedAtWall, endedAtWall };
}

export function clearPendingStop(): void {
  if (!storage) return;
  storage.set('pendingStop', 0);
}
