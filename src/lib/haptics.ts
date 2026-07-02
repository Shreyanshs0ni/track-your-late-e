import * as Haptics from 'expo-haptics';

import { useSettings } from '@/store/settings-store';

export type HapticKind = 'light' | 'medium' | 'success' | 'warning';

export function useHaptic() {
  const enabled = useSettings((s) => s.haptics);
  return (kind: HapticKind = 'medium') => {
    if (!enabled) return;
    if (kind === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (kind === 'warning') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } else {
      const style =
        kind === 'light'
          ? Haptics.ImpactFeedbackStyle.Light
          : Haptics.ImpactFeedbackStyle.Medium;
      Haptics.impactAsync(style).catch(() => {});
    }
  };
}
