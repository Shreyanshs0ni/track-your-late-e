# M3 — Interactive iOS Home-Screen Widget

The widget is **code-complete**. It can't run in Expo Go and needs a custom dev
build, so the remaining steps run on your Mac (Xcode 16+, macOS 15+).

## What was built

- **`targets/widget/`** — a WidgetKit extension added via `@bacons/apple-targets`:
  - `index.swift` — `@main` WidgetBundle, the widget, and the SwiftUI view (live
    `Text(timerInterval:)` clock + Start/Pause/Resume/Stop buttons).
  - `TimelineProvider.swift` — reads shared state; `.never` policy (the clock
    self-ticks, so no per-second reloads).
  - `_shared/SharedState.swift` — App Group keys + read/write + elapsed math
    (mirrors `src/lib/time.ts`). Linked into **both** the app and the widget.
  - `_shared/Intents.swift` — the Start/Pause/Resume/Stop App Intents (iOS 17+).
  - `expo-target.config.js` — target config (deploymentTarget 17.0, App Group).
- **`src/services/widget-bridge.ts`** — writes the App Group state + reloads the
  widget, reads it back, and drains a widget-initiated Stop.
- **`src/store/timer-store.ts`** — `reconcileFromWidget()` folds widget button
  presses back into the app on foreground (and preserves a widget Stop's duration).
- **`src/app/_layout.tsx`** — re-merges on every foreground; seeds on launch.
- **`app.json`** — registers the plugin, the App Group entitlement, and `appleTeamId`.

## Before you build (one-time Apple setup)

1. **Team ID** → Xcode ▸ Settings ▸ Accounts ▸ your team ▸ *Team ID* (10 chars,
   e.g. `A1B2C3D4E5`). Put it in `app.json` → `ios.appleTeamId`
   (replace `REPLACE_WITH_YOUR_TEAM_ID`).
2. **App Group** → [developer.apple.com](https://developer.apple.com) ▸
   Identifiers ▸ App Groups ▸ **+** ▸ create **`group.com.trackyourlate.app`**.
   (Xcode automatic signing can also create it on first build.)
3. The App Group string must be **byte-identical** in all three places (it already
   is): `app.json`, `targets/widget/expo-target.config.js`, and
   `SharedState.swift` (`Shared.appGroup`).

## Build & run

```bash
cd ~/Desktop/track-your-late

# Generate the native iOS project + link the widget target.
# --clean is REQUIRED whenever you add/rename files under _shared/ or change
# expo-target.config.js / app.json.
npx expo prebuild -p ios --clean

# Build & run a dev client (simulator must be iOS 17+, or use a device).
npx expo run:ios            # default simulator
# npx expo run:ios --device # pick your connected iPhone
```

Then long-press the home screen ▸ **+** ▸ search **Track Your Late** ▸ add the widget.

> Changing **only Swift inside the widget** → rebuild from Xcode (`xed ios`, pick
> the `TrackYourLateWidget` scheme). Changing `_shared/` membership,
> `expo-target.config.js`, or `app.json` → re-run `expo prebuild -p ios --clean`.

## Test checklist

1. **Idle widget** shows "Not waiting / 00:00 / ▶ Start".
2. **Start on the widget** → clock self-ticks (00:01, 00:02…). Open the app → the
   running timer is already reflected (foreground reconcile).
3. **Start in the app, background it** → the widget updates within ~1s.
4. **Pause/Resume on the widget** → clock freezes/resumes; the app adopts the
   state on next foreground.
5. **Stop on the widget** → widget returns to idle; open the app → it opens the
   Stop & Label sheet with the **correct duration** (the pending-stop hand-off).
6. **Math cross-check** → pause/resume a few times; app clock and widget clock
   stay within ~1s (both use `accumulatedMs + (running ? now − runStartWall : 0)`).

## Gotchas (all load-bearing)

- **iOS 17+ required.** `Button(intent:)` and `Text(timerInterval:)` need 17.
  On iOS 16 the buttons render but do nothing.
- **App Group must match exactly.** A mismatch makes `UserDefaults(suiteName:)`
  return an isolated store → the widget looks "stuck at 00:00". #1 cause of a dead
  widget.
- **No boolean storage.** `ExtensionStorage.set()` has no boolean path; booleans
  are written as `0/1` ints (handled in `widget-bridge.ts`) and read with
  `integer(forKey:) == 1` (in `SharedState.swift`).
- **Locked device defers intents.** iOS queues `perform()` until unlock; the math
  is wall-clock-anchored, so elapsed stays correct after a deferred tap.
- **Widget presses don't wake JS.** The intent mutates UserDefaults in Swift only;
  `reconcileFromWidget` on `AppState 'active'` is what folds it back in. A widget
  tap made while the app is already foregrounded is picked up on the next refocus.
- **`--clean` after `_shared/` changes** or the app target can't see the intent
  types ("cannot find StartWaitIntent in scope").
