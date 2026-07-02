// Register the Android widget headless task at module load (imported from
// index.js). Guarded + lazy-required so Expo Go — where the native module is
// absent — degrades to a no-op instead of crashing at startup.
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { widgetTaskHandler } = require('./widget-task-handler');
  registerWidgetTaskHandler(widgetTaskHandler);
} catch (e) {
  if (__DEV__) console.log('[register-widget] android-widget unavailable (Expo Go?)', e);
}
