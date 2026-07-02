import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { configureNotifications, handleReminderTaps } from '@/services/notifications';
import { syncWidget } from '@/services/widget-bridge';
import { useTimer } from '@/store/timer-store';
import { useWaits } from '@/store/waits-store';

export default function RootLayout() {
  const scheme = useColorScheme();

  useEffect(() => {
    configureNotifications();
    useWaits.getState().load();

    const onLaunch = () => {
      void useTimer.getState().reconcileReminderOnLaunch(); // recover Android-dropped reminders
      useTimer.getState().reconcileFromWidget(); // fold in any widget button presses
      syncWidget(useTimer.getState()); // seed the widget from the rehydrated timer
    };
    let unsubHydrate: (() => void) | undefined;
    if (useTimer.persist.hasHydrated()) onLaunch();
    else unsubHydrate = useTimer.persist.onFinishHydration(onLaunch);

    // Re-merge widget state every time the app returns to the foreground.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') useTimer.getState().reconcileFromWidget();
    });

    // Tapping a "still waiting?" reminder lands on Home (the active timer).
    const unsubTap = handleReminderTaps(() => router.navigate('/'));

    return () => {
      unsubHydrate?.();
      sub.remove();
      unsubTap();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <StatusBar style="auto" />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings"
            options={{ title: 'Settings', presentation: 'modal' }}
          />
          <Stack.Screen
            name="stop-label"
            options={{
              presentation: 'modal',
              headerShown: false,
              gestureEnabled: false,
            }}
          />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
