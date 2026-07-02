import * as React from 'react';

import type { WidgetSharedState } from '@/lib/types';
import {
  toSharedState,
  type WidgetPendingStop,
  type WidgetSyncInput,
} from './widget-shared';
import {
  clearPendingStopBlob,
  readPendingStopBlob,
  readSharedBlob,
  widgetStore,
  writeSharedBlob,
} from './widget-store';

// Android implementation of the widget bridge (Metro resolves this over
// widget-bridge.ts on Android). Keeps the exact same public API as the iOS
// bridge so timer-store.ts's reconcileFromWidget() works unchanged.
//
// react-native-android-widget (and the widget UI that imports it) are
// lazy-required inside syncWidget, AFTER the widgetStore() guard — so on Expo Go
// (no native module) this module loads and no-ops instead of crashing at import.

export { toSharedState };
export type { WidgetPendingStop, WidgetSyncInput };

const WIDGET_NAME = 'TrackYourLate'; // == app.json widget name & handler case

export function syncWidget(s: WidgetSyncInput): void {
  const shared = toSharedState(s);
  if (!widgetStore()) {
    if (__DEV__) console.log('[widget] (no native store) →', shared);
    return;
  }
  writeSharedBlob(shared);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestWidgetUpdate } = require('react-native-android-widget');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TrackYourLateWidget } = require('../widgets/TrackYourLateWidget');
    // Repaint so the static "Waiting since H:MM" label reflects the new state.
    void requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: () => React.createElement(TrackYourLateWidget, { state: shared }),
      widgetNotFound: () => {
        // No widget on the home screen yet — nothing to update.
      },
    });
  } catch (e) {
    if (__DEV__) console.log('[widget] update failed', e);
  }
}

export function readWidgetState(): WidgetSharedState | null {
  return readSharedBlob();
}

export function readPendingStop(): WidgetPendingStop | null {
  return readPendingStopBlob();
}

export function clearPendingStop(): void {
  clearPendingStopBlob();
}
