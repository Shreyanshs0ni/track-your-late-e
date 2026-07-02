/**
 * Config for the Track Your Late WidgetKit target, consumed by
 * @bacons/apple-targets. The plugin links every .swift file in this folder into
 * the widget extension, and every file under `_shared/` into BOTH the widget and
 * the main app target (required so the App Intents are visible to the host app).
 *
 * @type {(config: import('expo/config').ExpoConfig) => import('@bacons/apple-targets/build/config').Config}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'TrackYourLateWidget',
  // iOS 17 is the floor for interactive widgets — Button(intent:) + App Intents.
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents'],
  // Mirror the app's App Group so the widget + app share one UserDefaults suite.
  entitlements: {
    'com.apple.security.application-groups':
      config.ios?.entitlements?.['com.apple.security.application-groups'],
  },
});
