"use no memo";
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { formatDuration, formatTimeOfDay } from '@/lib/time';
import type { WidgetSharedState } from '@/lib/types';

// Custom click-action ids dispatched to the headless handler. Avoid the reserved
// 'OPEN_APP' / 'OPEN_URI' strings for control buttons.
export const ACTIONS = {
  START: 'TYL_START',
  PAUSE: 'TYL_PAUSE',
  RESUME: 'TYL_RESUME',
  STOP: 'TYL_STOP',
} as const;

const BG = '#101114';
const CARD = '#181A1F';
const TEXT = '#E6EDF3';
const MUTED = '#8B949E';
const GREEN = '#22C55E';
const AMBER = '#F59E0B';
const RED = '#EF4444';

function Pill({ text, action, color }: { text: string; action: string; color: `#${string}` }) {
  return (
    <FlexWidget
      clickAction={action}
      accessibilityLabel={text}
      style={{
        height: 44,
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color,
        borderRadius: 12,
        marginHorizontal: 4,
      }}>
      <TextWidget text={text} style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }} />
    </FlexWidget>
  );
}

export function TrackYourLateWidget({ state }: { state: WidgetSharedState }) {
  const since = state.startedAtWall ? formatTimeOfDay(state.startedAtWall) : '';
  const banked = formatDuration(state.accumulatedMs); // static snapshot — no live tick this milestone

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: BG,
        borderRadius: 16,
        padding: 12,
      }}>
      {/* Header */}
      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'match_parent',
        }}>
        <TextWidget
          text="⏳ TRACK YOUR LATE"
          style={{ color: MUTED, fontSize: 11, fontWeight: '600' }}
        />
        <TextWidget
          text={!state.isActive ? 'Idle' : state.isPaused ? 'Paused' : 'Waiting'}
          style={{
            color: !state.isActive ? MUTED : state.isPaused ? AMBER : GREEN,
            fontSize: 11,
            fontWeight: '700',
          }}
        />
      </FlexWidget>

      {/* Label + static "Waiting since" line */}
      <FlexWidget
        style={{
          flexDirection: 'column',
          width: 'match_parent',
          backgroundColor: CARD,
          borderRadius: 12,
          padding: 10,
        }}>
        <TextWidget
          text={state.isActive ? state.label || 'Waiting' : 'Not waiting'}
          truncate="END"
          maxLines={1}
          style={{ color: TEXT, fontSize: 17, fontWeight: '700' }}
        />
        <TextWidget
          text={
            !state.isActive
              ? 'Tap Start to begin a wait'
              : state.isPaused
                ? `Paused · ${banked} so far`
                : `Waiting since ${since}`
          }
          style={{ color: MUTED, fontSize: 13, marginTop: 4 }}
        />
      </FlexWidget>

      {/* Buttons */}
     <FlexWidget
  style={{
    flexDirection: 'row',
    alignItems: 'center',
    width: 'match_parent',
  }}
>
  {!state.isActive && (
    <Pill text="▶ Start" action={ACTIONS.START} color={GREEN} />
  )}

  {state.isActive && (
    <Pill
      text={state.isPaused ? '▶ Resume' : '❚❚ Pause'}
      action={state.isPaused ? ACTIONS.RESUME : ACTIONS.PAUSE}
      color={state.isPaused ? GREEN : AMBER}
    />
  )}

  {state.isActive && (
    <Pill text="■ Stop" action={ACTIONS.STOP} color={RED} />
  )}
</FlexWidget>
    </FlexWidget>
  );
}
