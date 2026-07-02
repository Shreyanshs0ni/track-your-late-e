import { Platform } from 'react-native';

import type { WidgetSharedState } from '@/lib/types';
import type { WidgetPendingStop } from './widget-shared';

// Synchronous MMKV-backed shared store for the Android home-screen widget. The
// app (via widget-bridge.android.tsx) AND the react-native-android-widget
// headless task run in the SAME Android process and open this with the SAME id,
// so reads/writes share one backing file.
//
// Verified against react-native-mmkv 4.3.2 (Nitro):
//   - instances are created with createMMKV({ id }) (the `new MMKV()` class is gone)
//   - getters return `undefined` for missing keys; contains() tests presence
//   - encoding matches the iOS App Group blob: booleans as 0/1, null runStartWall
//     as -1 — so the same decode is symmetric across platforms.
//
// Degrades to no-op/null when native MMKV is absent (Expo Go), so importing this
// module never crashes.

export const MMKV_WIDGET_ID = 'trackyourlate.widget';

interface WidgetKV {
  set(key: string, value: boolean | string | number): void;
  getString(key: string): string | undefined;
  getNumber(key: string): number | undefined;
  contains(key: string): boolean;
  remove(key: string): boolean;
}

let _store: WidgetKV | null | undefined; // undefined = untried, null = unavailable

export function widgetStore(): WidgetKV | null {
  if (_store !== undefined) return _store;
  if (Platform.OS !== 'android') {
    _store = null; // iOS uses ExtensionStorage in widget-bridge.ts
    return _store;
  }
  try {
    // Lazy require so Expo Go (no native module) never touches it at import.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMMKV } = require('react-native-mmkv');
    _store = createMMKV({ id: MMKV_WIDGET_ID }) as WidgetKV;
  } catch (e) {
    if (__DEV__) console.log('[widget-store] MMKV unavailable (Expo Go?)', e);
    _store = null;
  }
  return _store;
}

function n(m: WidgetKV, key: string): number | null {
  const v = m.getNumber(key);
  return v == null ? null : v;
}

export function readSharedBlob(): WidgetSharedState | null {
  const m = widgetStore();
  if (!m || !m.contains('isActive')) return null;
  const run = n(m, 'runStartWall');
  return {
    isActive: n(m, 'isActive') === 1,
    isPaused: n(m, 'isPaused') === 1,
    startedAtWall: n(m, 'startedAtWall') ?? 0,
    runStartWall: run != null && run > 0 ? run : null,
    accumulatedMs: n(m, 'accumulatedMs') ?? 0,
    label: m.getString('label') ?? 'Waiting',
  };
}

export function writeSharedBlob(s: WidgetSharedState): void {
  const m = widgetStore();
  if (!m) return;
  m.set('isActive', s.isActive ? 1 : 0);
  m.set('isPaused', s.isPaused ? 1 : 0);
  m.set('startedAtWall', s.startedAtWall);
  m.set('runStartWall', s.runStartWall ?? -1);
  m.set('accumulatedMs', s.accumulatedMs);
  m.set('label', s.label);
}

export function readPendingStopBlob(): WidgetPendingStop | null {
  const m = widgetStore();
  if (!m || n(m, 'pendingStop') !== 1) return null;
  const endedAtWall = n(m, 'pendingStopEndedAt') ?? Date.now();
  const durationMs = Math.max(0, n(m, 'pendingStopMs') ?? 0);
  const startedAtWall = n(m, 'pendingStopStartedAt') || endedAtWall - durationMs;
  return { durationMs, startedAtWall, endedAtWall };
}

export function writePendingStopBlob(p: WidgetPendingStop): void {
  const m = widgetStore();
  if (!m) return;
  m.set('pendingStop', 1);
  m.set('pendingStopMs', p.durationMs);
  m.set('pendingStopStartedAt', p.startedAtWall);
  m.set('pendingStopEndedAt', p.endedAtWall);
}

export function clearPendingStopBlob(): void {
  const m = widgetStore();
  if (!m) return;
  m.set('pendingStop', 0);
}
