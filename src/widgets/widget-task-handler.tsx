import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import {
  readSharedBlob,
  writePendingStopBlob,
  writeSharedBlob,
} from '@/services/widget-store';
import { ACTIONS, TrackYourLateWidget } from './TrackYourLateWidget';
import {
  applyPause,
  applyResume,
  applyStart,
  applyStop,
  DEFAULT_STATE,
} from './widget-transitions';

// Headless task: runs even when the app is closed. Switches on widgetAction (the
// event) and, for WIDGET_CLICK, on clickAction (the button id). Mutates the
// shared MMKV blob via the pure transitions, writes the pending-stop hand-off on
// Stop (so the app records the real duration), and repaints. Keep it synchronous
// and fast — no setTimeout/setInterval loops (the OS kills long-lived tasks).
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetInfo.widgetName !== 'TrackYourLate') return;
  if (props.widgetAction === 'WIDGET_DELETED') return;

  const now = Date.now();
  let state = readSharedBlob() ?? { ...DEFAULT_STATE };

  if (props.widgetAction === 'WIDGET_CLICK') {
    switch (props.clickAction) {
      case ACTIONS.START:
        state = applyStart(state, now);
        break;
      case ACTIONS.PAUSE:
        state = applyPause(state, now);
        break;
      case ACTIONS.RESUME:
        state = applyResume(state, now);
        break;
      case ACTIONS.STOP: {
        const { next, stoppedMs } = applyStop(state, now);
        if (state.isActive) {
          writePendingStopBlob({
            durationMs: stoppedMs,
            startedAtWall: state.startedAtWall || now - stoppedMs,
            endedAtWall: now,
          });
        }
        state = next;
        break;
      }
      default:
        break; // unknown id / OPEN_APP (handled natively)
    }
    writeSharedBlob(state);
  }

  props.renderWidget(<TrackYourLateWidget state={state} />);
}
