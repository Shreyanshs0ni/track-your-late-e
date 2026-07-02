// Default / iOS / web: no Android widget task handler to register.
// (iOS interactivity is handled natively by WidgetKit App Intents.)
// Metro resolves register-widget.android.ts on Android instead of this file, so
// react-native-android-widget is never loaded on other platforms.
export {};
