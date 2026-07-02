import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'wait-reminders';

// Show the banner even when the app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let configured = false;

export async function configureNotifications(): Promise<void> {
  if (configured) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Wait reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: undefined,
    });
  }
  configured = true;
}

export async function ensurePermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/**
 * One repeating TIME_INTERVAL trigger = one of iOS's 64 pending slots, repeating
 * forever. The 64-cap never binds for a single-active-timer app. Returns the
 * scheduled id (persist it so it can be cancelled), or null if not permitted.
 */
export async function scheduleReminder(intervalSec: number): Promise<string | null> {
  try {
    const granted = await ensurePermissions();
    if (!granted) return null;
    const trigger: Notifications.TimeIntervalTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(60, Math.round(intervalSec)), // iOS requires >= 60s when repeating
      repeats: true,
      channelId: CHANNEL_ID,
    };
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Still waiting? ⏳',
        body: 'Tap to update or stop your wait.',
        data: { kind: 'wait-reminder' },
      },
      trigger,
    });
  } catch {
    return null;
  }
}

export async function cancelReminder(id: string | null | undefined): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // best-effort
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // best-effort
  }
}

/** Identifiers of all notifications the OS currently has scheduled. */
export async function getScheduledIds(): Promise<string[]> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((n) => n.identifier);
  } catch {
    return [];
  }
}

/** Immediate "wait started" ping (opt-in). Returns the id so it can be cancelled. */
export async function fireStartPing(): Promise<string | null> {
  try {
    if (!(await ensurePermissions())) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: 'Wait started ⏳', body: 'Tracking your wait now.', data: { kind: 'wait-start' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        repeats: false,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

/** Fire a one-off reminder a few seconds out so the user can verify delivery. */
export async function sendTestReminder(): Promise<boolean> {
  try {
    if (!(await ensurePermissions())) return false;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Still waiting? ⏳', body: 'This is a test reminder.', data: { kind: 'wait-reminder' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 3,
        repeats: false,
        channelId: CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Route reminder taps. Handles BOTH the warm case (listener) and the cold-launch
 * case (getLastNotificationResponseAsync) — the listener alone does NOT fire when
 * the app is launched from a killed state. Returns an unsubscribe.
 */
export function handleReminderTaps(onTap: () => void): () => void {
  const isReminder = (resp: Notifications.NotificationResponse | null) =>
    resp?.notification.request.content.data?.kind === 'wait-reminder';

  Notifications.getLastNotificationResponseAsync()
    .then((resp) => {
      if (isReminder(resp)) {
        onTap();
        // Clear it so the same tap isn't reprocessed on the next cold launch.
        void Notifications.clearLastNotificationResponseAsync().catch(() => {});
      }
    })
    .catch(() => {});

  const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
    if (isReminder(resp)) onTap();
  });
  return () => sub.remove();
}
