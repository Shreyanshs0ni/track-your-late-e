# M4 — Interactive Android Home-Screen Widget

Code-complete. Needs a custom dev build (it uses `react-native-android-widget` +
`react-native-mmkv`, both native — not available in Expo Go).

## What was built

- **Widget UI** — [src/widgets/TrackYourLateWidget.tsx](../src/widgets/TrackYourLateWidget.tsx):
  header, label, a **static "Waiting since 2:14 PM"** line, and Start / Pause /
  Resume / Stop buttons (`FlexWidget` + `TextWidget`, each with a `clickAction`).
- **Headless task** — [src/widgets/widget-task-handler.tsx](../src/widgets/widget-task-handler.tsx):
  runs **even when the app is closed**; mutates shared state via pure transitions
  ([widget-transitions.ts](../src/widgets/widget-transitions.ts)) and writes a
  **pending-stop hand-off** on Stop so the app records the real duration.
- **Shared store** — [src/services/widget-store.ts](../src/services/widget-store.ts):
  one MMKV file (`id: trackyourlate.widget`) read/written by both the app and the
  headless task (same process). Lazy + guarded so Expo Go never crashes.
- **Android bridge** — [src/services/widget-bridge.android.tsx](../src/services/widget-bridge.android.tsx):
  same public API as the iOS bridge (`syncWidget` / `readWidgetState` /
  `readPendingStop` / `clearPendingStop`), so `timer-store.ts`'s
  `reconcileFromWidget()` works unchanged across platforms.
- **Entry** — [index.js](../index.js) → `register-widget` (Android-only registers
  the task handler; iOS resolves to a no-op so the widget code never loads there).
- **app.json** — the `react-native-android-widget` plugin is configured with the
  `TrackYourLate` widget (250×110dp, 4×2 cells).

## Build & run

```bash
cd ~/Desktop/track-your-late

# Generate native android project + the widget provider (config plugin).
npx expo prebuild -p android --clean

# Build + install the dev build on a connected device / running emulator.
npx expo run:android
```

Add the widget: long-press the home screen → **Widgets** → **Track Your Late** →
drag to the home screen (fires `WIDGET_ADDED` → first render).

> Changing JS only → Fast Refresh / `expo start --dev-client` is enough.
> Changing `app.json` widget config or native deps → re-run `expo prebuild -p android --clean`.

## Test checklist

1. **Idle widget** shows "Not waiting / Tap Start to begin / ▶ Start".
2. **Swipe the app away** (out of foreground — but don't *force-stop*). Tap **Start**
   on the widget → label flips to "Waiting since H:MM", buttons become Pause / Stop.
   The handler ran headless.
3. **Pause / Resume** → "Paused · Ns so far" / re-anchors.
4. **Stop** → widget returns to idle. Open the app → it opens the Stop & Label
   sheet with the **correct duration** (the pending-stop hand-off).
5. **Start in the app** → the on-screen widget updates (via `requestWidgetUpdate`).

## Known gotchas (all load-bearing)

- **Android 7+ (API 24) for button taps.** Older devices render the widget but
  `clickAction` won't fire; tapping the card still opens the app.
- **Static label by design — no live tick.** The handler only runs on widget
  *events*, and `updatePeriodMillis` has a hard **30-minute floor**. "Waiting since
  H:MM" is an anchor, so it's always correct without ticking. A true per-second
  tick is a later native-`Chronometer` fast-follow.
- **Headless-JS limits.** The task runs in a WorkManager worker and must finish
  fast. All work is synchronous MMKV + one `renderWidget`. **No `setTimeout`/
  `setInterval` loops** — the OS kills long-lived tasks.
- **Force-stop / aggressive OEMs.** If the user force-stops the app (Settings) or
  an OEM battery manager (Xiaomi/Huawei/Samsung) kills the process, Android won't
  launch the headless task; taps are no-ops until the app is reopened. The app's
  `reconcileFromWidget()` on next foreground is the recovery path. (Swiping from
  recents is fine; force-stop is the killer.)
- **Dev build required — not Expo Go.** Both native modules are absent from Expo
  Go, where `widgetStore()` returns `null` and the bridge no-ops.
- **Single MMKV id is the contract.** App + headless task both open
  `id: 'trackyourlate.widget'`. Don't change one without the other.
- **Separate from app persistence.** The widget MMKV file is unrelated to the
  Zustand/AsyncStorage timer persistence (`src/lib/kv.ts`); don't merge them.

## Known limitations (deferred from the M5 review)

These two edges need a shared-schema/queue change spanning the iOS Swift target,
the Android handler, and the JS bridge — large and not on-device-verifiable here,
so they're documented rather than half-built. Both are recoverable by opening the
app between widget-only waits.

- **Multiple completed waits done entirely on the widget between app opens:** the
  Stop hand-off is a single slot, so only the **most recent** widget Stop is
  recorded. Open the app after a wait (it drains the hand-off) before starting and
  stopping another purely from the widget. The recorded wait's duration is always
  correct; this only affects *how many* widget-only waits are captured.
- **`pausedMs` precision across a widget-only pause/resume:** if you pause **and**
  resume entirely on the widget while the app is closed, the "(paused X, not
  counted)" figure can slightly under-count (the widget blob doesn't carry the
  pause-start instant). The recorded **waiting duration is always accurate** — only
  the secondary paused-total display is affected.
