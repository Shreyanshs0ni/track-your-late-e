# Track Your Late — Implementation Plan

> An offline, on-device waiting-time tracker for iOS + Android. One active wait at a time, a live interactive home-screen widget with real start/pause buttons, a 10-minute "still waiting?" nudge, on-stop labeling, and a dashboard with monthly totals plus playful "activity-library" insights ("that wait = 3 sitcom episodes").

This plan is **plan-first**: nothing below has been built yet. It is written so an engineer can start at Milestone 1 and ship incrementally. It is honest about the two genuinely hard parts (the Android live-ticking widget and cross-platform widget plumbing) and tells you exactly where the cheap fallbacks are.

---

## 0. Locked Decisions (2026-06-30)

| Decision | Choice |
|---|---|
| Platforms | iOS + Android |
| Framework | React Native + Expo (custom dev build via EAS) |
| iOS minimum | **17.0** (required for interactive widget buttons / App Intents) |
| Android widget clock | **Static "Waiting since …" label first**; native `Chronometer` live-tick is a fast-follow behind a flag |
| Duration semantics | **Excludes paused time**; `pausedMs` tracked separately |
| Insights units default | **Metric (km)** — user-changeable in Settings |
| Reminder cadence | Every **10 min**, first nudge at **+10 min** (no t=0 ping) |
| iOS widget tooling | **`@bacons/apple-targets`** (chosen over Expo's first-party module) |
| Concurrency | **One active wait at a time** |
| Labeling | Category (preset) **+** free-text title on stop |
| Insights style | Activity library ("≈ 3 episodes / 1.5 km walked") |

---

## 1. Recommended Tech Stack

| Concern | Choice | Version (June 2026) | Why |
|---|---|---|---|
| Framework | **Expo SDK 56** | 56 (RN 0.85, React 19.2) | Current stable; New Architecture + Hermes default; iOS min 16.4; first-party `expo` widgets module available. Don't chase SDK 57 beta (~Aug 2026) mid-build. |
| Build | **EAS Build + custom dev client** | `eas-cli` latest | Native widgets need Continuous Native Generation (config plugins + `expo prebuild`). **Expo Go cannot run any of this.** |
| Navigation | **expo-router** | bundled with SDK 56 | File-based; clean `(tabs)` group for Home / Dashboard / Library. SDK 56 requires importing nav primitives from `expo-router`, not `@react-navigation/*`. |
| State | **Zustand + persist middleware** | zustand ^5 | ~1.1 KB, single-store model fits this small surface. Selectors derive monthly totals from the event list. |
| Fast KV / shared state | **react-native-mmkv** | ^4.3.2 | Synchronous (~30× AsyncStorage). Synchronous matters because the **Android widget headless task** and the app both read/write the same active-timer record. New Arch (RN ≥ 0.76) ✓. |
| Structured store / aggregation | **expo-sqlite** | bundled with SDK 56 | Real SQL: indexed queries, `GROUP BY` for monthly totals, transactions, `PRAGMA user_version` migrations. This is the **system of record for finished waits**. |
| iOS widget | **@bacons/apple-targets** | ^4.0.7 (pub. 2026-05-13) | Adds a real WidgetKit extension target via CNG. Ships `ExtensionStorage` JS API for App Group `UserDefaults` + `reloadWidget()`. Mature, well-documented, agent-skill doc included. (`expo` first-party widgets module is a viable alternative but I recommend `@bacons/apple-targets` for finer Xcode-target control.) |
| Android widget (buttons) | **react-native-android-widget** | ^0.20.3 (pub. 2026-05-02) | Real per-element `clickAction` buttons routed to a Headless-JS `widgetTaskHandler` that runs **app-closed**. Official Expo config plugin. |
| Android widget (live tick) | **native `Chronometer`** via a **custom Expo config plugin / Glance RemoteViews** | platform API | The one piece RN-android-widget cannot do (no Chronometer primitive, 30-min update cap). `RemoteViews.setChronometer(...)` self-ticks in the launcher process with the app dead. **Treat as a nice-to-have behind a flag** (see §5, §10). |
| Notifications | **expo-notifications** | bundled with SDK 56 | One repeating `TIME_INTERVAL` trigger (`seconds: 600, repeats: true`). Fully offline; survives app kill. |
| Charts | **react-native-gifted-charts** | ^1.4 (+ `react-native-svg`) | JS-first, animated, **no Skia dependency** → fastest path for tiny monthly aggregates. Avoids the victory-native/Skia weight. |

**Hard toolchain coupling (write this on the wall):** macOS 15, Xcode 16+ (SDK 56 wants Xcode 26.x), CocoaPods 1.16.2+, Node ≥ 20.19.4. Every native dep bump (MMKV, expo-notifications, both widget libs) can require a fresh dev-client build. Pin versions; rebuild deliberately. CI macOS runner images must match.

**Why two stores (SQLite + MMKV), explicitly:** SQLite owns *finished* `WaitEvent` rows because the dashboard needs `SUM(durationMs) GROUP BY month` and category breakdowns — trivial in SQL, painful as a JS reduce over JSON. MMKV owns the *single tiny active-timer blob* because it's synchronous, it's the only thing the Android headless widget task touches, and it maps to the iOS App Group `UserDefaults` blob the iOS widget reads. **Do not put the SQLite DB in the App Group container** — cross-process file locks + iOS background suspension cause the `0xDEAD10CC` watchdog kill. Keep the DB app-private; materialize only the small active-state blob into shared storage.

---

## 2. High-Level Architecture (text diagram)

```
                          ┌───────────────────────────────────────────────┐
                          │                 RN APP (Expo)                   │
                          │                                                 │
                          │  expo-router (tabs)                             │
                          │   ├─ Home / Active Timer                        │
                          │   ├─ Dashboard (gifted-charts)                  │
                          │   ├─ History                                    │
                          │   ├─ Library (insights)                         │
                          │   └─ Settings                                   │
                          │                                                 │
                          │  Zustand store (status, startedAt,              │
                          │     accumulatedMs, label) ── selectors          │
                          │                                                 │
                          │  TimerService   NotificationService   InsightsEngine
                          └───────┬───────────────┬───────────────────┬────┘
                                  │               │                    │
            writes finished waits │               │ schedules/cancels  │ reads waits
                                  ▼               ▼                    ▼
                    ┌──────────────────┐  ┌───────────────────┐  (pure functions
                    │  expo-sqlite     │  │ expo-notifications │   over SQLite rows)
                    │  `waits` table   │  │ 1 repeating        │
                    │  (APP-PRIVATE)   │  │ TIME_INTERVAL 600s │
                    │  system of record│  │ → OS-owned schedule│
                    └──────────────────┘  └───────────────────┘
                                  │
            mirrors ACTIVE state  │ (tiny blob only: isActive,isPaused,
            on every transition   │  startedAtWall, accumulatedMs, label)
                                  ▼
        ┌─────────────────────────────────────────────────────────────────┐
        │                 SHARED ACTIVE-TIMER STATE                         │
        │                                                                   │
        │   iOS: App Group UserDefaults (group.<bundleId>.shared)           │
        │        via @bacons/apple-targets ExtensionStorage                 │
        │                                                                   │
        │   Android: MMKV / SharedPreferences (same blob)                   │
        └───────────────┬─────────────────────────────────┬───────────────┘
                        │                                  │
            app→widget  │ reloadWidget() /                 │ requestWidgetUpdate()
            (push)      │ reloadAllTimelines()             │
                        ▼                                  ▼
        ┌───────────────────────────────┐   ┌─────────────────────────────────┐
        │   iOS WidgetKit extension     │   │   Android home-screen widget     │
        │   (StaticConfiguration)       │   │   (RemoteViews / Glance)         │
        │                               │   │                                  │
        │  • Button(intent: StartWait)  │   │  • clickAction="TOGGLE"/"STOP"   │
        │    Button(intent: PauseWait)  │   │    → Headless-JS widgetTaskHandler
        │  • Text(timerInterval:        │   │  • <Chronometer> self-ticks      │
        │      pauseTime:) self-ticks   │   │    (native plugin; optional)     │
        │  AppIntents live in _shared/  │   │                                  │
        └───────────────┬───────────────┘   └────────────────┬────────────────┘
                        │                                     │
        widget→app NOT pushed live ─── reconcile on AppState 'active' ───┘
        (re-read shared blob, fold widget-side presses back into Zustand + SQLite)
```

**Three data flows to internalize:**
1. **app → widget** is *push*: after any state transition the app writes the shared blob and calls `reloadWidget()` (iOS) / `requestWidgetUpdate()` (Android).
2. **widget → app** is *pull*: widget button presses mutate shared storage but the running app is **not** notified. The app reconciles on `AppState === 'active'` — re-reads the blob, folds any widget-side changes (e.g. a pause done on the widget) back into Zustand, and on stop writes the finished row to SQLite.
3. **The visible ticking clock never goes through JS or timeline reloads.** iOS uses `Text(timerInterval:)`; Android uses native `Chronometer`. Correctness is always `accumulatedMs + (running ? now − startedAt : 0)` from a persisted wall-clock anchor — never a `setInterval`.

---

## 3. Data Model (TypeScript-style)

```ts
// ─────────────────────────────────────────────────────────────
// 3.1  Finished wait — the system of record (one row in SQLite `waits`)
// ─────────────────────────────────────────────────────────────
type Category =
  | 'doctor' | 'restaurant' | 'transit' | 'queue'
  | 'oncall' | 'delivery' | 'dmv' | 'other';

interface WaitEvent {
  id: string;            // uuid
  category: Category;
  title: string;         // free-text label entered on stop, e.g. "DMV renewal"
  startedAtWall: number; // epoch ms — wall clock (survives reboot)
  endedAtWall: number;   // epoch ms
  durationMs: number;    // authoritative elapsed; excludes paused spans
  pausedMs: number;      // total time spent paused (for honesty/insights)
  notes?: string;
  createdAt: number;     // epoch ms (row insert time)
}

// SQLite schema (app-private DB, WAL on, index on startedAtWall):
//   CREATE TABLE waits (
//     id TEXT PRIMARY KEY NOT NULL,
//     category TEXT, title TEXT,
//     startedAtWall INTEGER NOT NULL, endedAtWall INTEGER NOT NULL,
//     durationMs INTEGER NOT NULL, pausedMs INTEGER DEFAULT 0,
//     notes TEXT, createdAt INTEGER NOT NULL
//   );
//   CREATE INDEX idx_waits_started ON waits(startedAtWall);

// ─────────────────────────────────────────────────────────────
// 3.2  Active timer — the ONLY live record. Lives in Zustand AND
//      mirrored into shared storage (App Group UserDefaults / MMKV).
//      Single active wait at a time → one object, not a list.
// ─────────────────────────────────────────────────────────────
type TimerStatus = 'idle' | 'running' | 'paused';

interface ActiveTimer {
  status: TimerStatus;
  startedAtWall: number | null;   // anchor for elapsed math (epoch ms)
  startedAtElapsed: number | null;// Android Chronometer base (SystemClock.elapsedRealtime) — reboot-volatile
  accumulatedMs: number;          // elapsed banked before the current running span
  draftCategory?: Category;       // optional pre-label while running
  draftTitle?: string;
  reminderNotificationId: string | null; // persisted to cancel the repeater
}

// The exact blob written to SHARED storage for the widget (keep it tiny + flat):
interface WidgetSharedState {
  isActive: boolean;      // status !== 'idle'
  isPaused: boolean;      // status === 'paused'
  startedAtWall: number;  // for label + Android reboot recompute
  accumulatedMs: number;  // banked elapsed at last transition
  label: string;          // draftTitle || draftCategory || "Waiting"
}
// elapsed(state) = state.accumulatedMs + (running ? Date.now() - startedAtWall : 0)

// ─────────────────────────────────────────────────────────────
// 3.3  Settings (MMKV; small, synchronous)
// ─────────────────────────────────────────────────────────────
interface Settings {
  reminderEnabled: boolean;        // default true
  reminderIntervalSec: number;     // default 600 (10 min)
  defaultCategory: Category;       // pre-select in the stop sheet
  insightUnitSystem: 'metric' | 'imperial'; // for distance-based activities
  haptics: boolean;
  schemaVersion: number;           // for migrations
}

// ─────────────────────────────────────────────────────────────
// 3.4  Activity-library mapping (static config, see §7)
// ─────────────────────────────────────────────────────────────
interface Activity {
  id: string;             // 'sitcom_episode'
  label: string;          // "sitcom episodes"
  singular: string;       // "sitcom episode"
  unitMs: number;         // duration of ONE unit, in ms (or ms/unit for rate-based)
  kind: 'count' | 'rate'; // count = N units; rate = e.g. km walked
  emoji?: string;
  copy: (n: number) => string; // "≈ 3 sitcom episodes"
}

// Insight produced for a given duration:
interface Insight {
  activityId: string;
  quantity: number;       // 3
  text: string;           // "That wait ≈ 3 sitcom episodes 📺"
}
```

---

## 4. Screen-by-Screen UX

**Tab bar:** Home · Dashboard · Library · (Settings via gear in header). History is reachable from Home and Dashboard.

### 4.1 Home / Active Timer (`(tabs)/index.tsx`)
- **Idle:** Big primary **Start** button. Optional quick-category chips (Doctor / Restaurant / Transit / …) to pre-label before starting. Small "Add to Home Screen widget" hint card on first run.
- **Running:** Large live elapsed clock (`MM:SS`, rolls to `H:MM:SS`). Driven by a JS `requestAnimationFrame`/1 s tick *only while the screen is foregrounded* — recomputed from `startedAtWall`, never trusted as the source of truth. **Pause** and **Stop** buttons. A subtle "reminder every 10 min" indicator.
- **Paused:** Frozen clock + paused badge, **Resume** / **Stop**.
- On foreground (`AppState 'active'`): reconcile from shared blob first (the widget may have paused/stopped while the app was away), *then* render.

### 4.2 Stop & Label sheet (bottom sheet)
- Triggered by Stop (from app or reconciled from widget). Shows the final duration prominently + the instant insight ("≈ 2 podcast episodes").
- **Category** selector (chips, default from `Settings.defaultCategory` or the running draft).
- **Title** free-text (`TextInput`, prefilled with draft, optional).
- Optional notes.
- **Save** writes the `WaitEvent` row to SQLite, clears active state + shared blob, cancels the reminder. **Discard** drops it.
- If the wait was stopped *from the widget while app was killed*, this sheet is presented on next app open (a "finish labeling your last wait" prompt), because labeling needs UI.

### 4.3 Dashboard (`(tabs)/dashboard.tsx`)
- **This month** hero: total waited time, # of waits, average wait, longest wait.
- **Monthly bar chart** (gifted-charts `BarChart`): total waited per month, last 6–12 months.
- **Category donut** (`PieChart`): share by category this month.
- **Headline insight** card: "You've waited 4h 20m this month — that's ≈ 5 movies 🎬." Tap → Library.
- Empty state for first-time users.

### 4.4 History
- Reverse-chronological list of `WaitEvent`s grouped by day. Row: category emoji, title, duration, time-of-day, per-row insight pill.
- Swipe to delete; tap to edit category/title. Search/filter by category (cheap SQL `WHERE`).

### 4.5 Library / Insights (`(tabs)/library.tsx`)
- "Your waiting, translated." For the selected period (month / all-time), show the total expressed across the full activity set: "≈ 12 sitcom episodes · ≈ 6 album listens · ≈ 18 km walked · ≈ 40 songs."
- Lets the user *feel* the cumulative cost of waiting — the product's signature moment.

### 4.6 Settings
- Reminder toggle + interval (10 min default; offer 5/10/15/30). Default category. Unit system (metric/imperial). Haptics. "How the widget works" help. Data export (JSON) / wipe.

---

## 5. Widget Design (iOS + Android)

Both widgets render the **same** logical content: a label, a live elapsed clock, and contextual buttons (**Start** when idle; **Pause/Resume** + **Stop** when active). Both read the shared active-state blob; neither stores anything itself.

### 5.1 iOS (WidgetKit + App Intents via @bacons/apple-targets) — **low risk, ship it**
- **Configuration:** `StaticConfiguration` + a `TimelineProvider` that reads the App Group `UserDefaults`. *Not* `AppIntentConfiguration` (that's for user-configurable widgets).
- **Buttons:** SwiftUI `Button("Pause", intent: PauseWait())` / `Button("Start", intent: StartWait())`, chosen by `entry.isActive`/`entry.isPaused`. Each intent's `perform()` mutates the shared `UserDefaults`, calls `WidgetCenter.shared.reloadAllTimelines()`, returns `.result()`. **Intents must live in `targets/widget/_shared/*.swift`** so they link into *both* the app and the extension, and must be registered in the `WidgetBundle` — easy-to-miss plugin requirement.
- **Live ticking:** `Text(timerInterval: startDate...distantFuture, pauseTime: <now if paused else nil>, countsDown: false)`. Self-ticks on-device with **zero** app/extension execution and **no per-second reloads** — this is the only battery-safe approach. `pauseTime` freezes the value on pause.
- **Sync:** RN writes via `ExtensionStorage` and calls `ExtensionStorage.reloadWidget()`. App re-reads the App Group on `AppState 'active'`.
- **Requirements:** `deploymentTarget: "17.0"` (interactive buttons need iOS 17+ App Intents). The *ticking timer* works on 16.1+, but the *buttons* need 17. Optional iOS-16 fallback = tap-to-open, non-interactive.
- **Known gotchas:** locked device defers intents until unlock (fine — the clock keeps ticking from its anchor); rapid taps can "fall through" and launch the app; `perform()` may not fire while app is foregrounded → make intents **idempotent**, write to the App Group, reconcile on resume. App Group id must be **identical** on both targets and provisioned in the Apple portal, or `UserDefaults` is silently `nil` → blank widget.
- **Effort:** ~3–4 days including provisioning, Swift intents, SwiftUI layout, and reconciliation.

### 5.2 Android (react-native-android-widget + optional native Chronometer)
- **Buttons:** primitives (`FlexWidget`/`TextWidget`) with `clickAction="TOGGLE" | "STOP" | "START"`. On tap, `registerWidgetTaskHandler` (registered in `index.js` next to `AppRegistry`) runs a **Headless-JS task even when the app is closed**: it mutates the MMKV/SharedPreferences active record, then `props.renderWidget(...)` to redraw. `clickAction` requires Android 7+ (older → tap-to-open).
- **Live ticking — the hard part:** the library has **no Chronometer primitive** and `updatePeriodMillis` is hard-capped at 30 minutes, so you **cannot** tick from JS app-closed. Two options:
  - **(A) Recommended baseline — "soft" timer:** show an anchor-based label ("Waiting since 2:14 PM" / "~12 min"), redrawn only on button tap, app open, and the 30-min update. Pure react-native-android-widget, **zero native code**, always correct after kill/reboot (wall-clock math). Lose the second-by-second animation only.
  - **(B) True live tick — native `Chronometer`:** inject a RemoteViews/Glance layout with `<Chronometer>` via a **custom Expo config plugin**. `RemoteViews.setChronometer(viewId, SystemClock.elapsedRealtime() - elapsedSoFar, null, running)` self-ticks in the launcher process, app dead. **Reboot bug:** `elapsedRealtime()` resets on reboot — you **must** persist `startedAtWall` and recompute the base on boot/update or the timer reads wrong. OEM launchers (MIUI/One UI/Huawei) may throttle redraws → smoothness not guaranteed.
- **Sync:** Headless task writes shared storage; the running app re-reads on foreground. App→widget redraw via `requestWidgetUpdate()` (reliable only when app/background task is alive).
- **Risks:** aggressive OEM battery managers can delay/kill the headless click task when force-stopped; `setTimeout` is unreliable in Android Headless JS — keep the handler `await`-based, no timer loops; cold-start latency per tap → guard the single-active-wait invariant against races on each write.
- **Effort:** Option A ~2–3 days. Option B adds ~4–6 days (native plugin + cross-OEM testing). **Recommendation: ship A in M4, treat B as a fast-follow behind a flag.**

> **Bottom line:** iOS gets a true ticking interactive widget cheaply. Android gets real interactive buttons cheaply; the *true live tick* is the only premium item, and there's a perfectly good static "waiting since" fallback if it gets expensive.

---

## 6. "Are you still waiting?" Notification Strategy

**The key fact that simplifies everything:** with one active timer you schedule **one repeating `TIME_INTERVAL` trigger**, which occupies **exactly one** of iOS's 64 pending slots and repeats forever. **The 64-cap never binds for this app, and you do NOT need the pre-schedule-N / reschedule-on-open dance.** That pattern is only for sub-60 s intervals or many distinct one-shots — neither applies here.

**Lifecycle:**
```ts
// on start / resume:
const id = await Notifications.scheduleNotificationAsync({
  content: { title: 'Still waiting?', body: 'Tap to update your wait.',
             data: { kind: 'wait-reminder' } },
  trigger: { type: SchedulableTriggerInputTypes.TIME_INTERVAL,
             seconds: 600, repeats: true, channelId: 'wait-reminders' },
});
// persist `id` on the ActiveTimer.

// on pause / stop:
await Notifications.cancelScheduledNotificationAsync(savedId);
// belt-and-suspenders on full stop:
// await Notifications.cancelAllScheduledNotificationsAsync();
```
- **600 s** clears iOS's 60 s minimum-when-repeating. First ping fires at start + 10 min (fire a one-shot immediately too if you want a ping at t=0).
- **Resume** = reschedule (new id); **pause/stop** = cancel + clear the stored id.
- **Survives app kill** on both platforms (OS owns the schedule). Cancel reliability: the old "repeats keeps firing" bug (#34782) was fixed (PR #35393, Mar 2025); still verify in QA with `getAllScheduledNotificationsAsync()`.

**Android specifics:**
- Create the `wait-reminders` channel at startup (API 26+) and request `POST_NOTIFICATIONS` at runtime (API 33+) — both are silent-failure surfaces if missed.
- The repeater is **inexact** (batched in Doze) → drift of minutes on idle/OEM-aggressive devices. **This is acceptable for a soft nudge.** Copy says "about every 10 minutes."
- **Do NOT** request `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM` — denied-by-default on Android 13/14 and Play restricts them to alarm/calendar apps → store-rejection risk for a waiting tracker.

**iOS cold-launch tap handling:** `addNotificationResponseReceivedListener` does **not** fire when launched from a killed state. Register it at **module top-level** *and* check `getLastNotificationResponseAsync()` at startup, or tap-to-label silently breaks.

**Why not Notifee:** its `IntervalTrigger` enforces a **hard 15-minute minimum**, so a true 10-minute cadence is impossible. expo-notifications is the correct pick. (Reserve Notifee only if a future requirement demands exact sub-15-min timing — not the case here.)

---

## 7. Activity-Library Insights Engine

**Mechanics:** Insights are pure functions over a duration in ms. For `kind: 'count'`, `quantity = round(durationMs / unitMs)`; for `kind: 'rate'` (distance/songs), `quantity = round(durationMs / unitMs)` where `unitMs` is "ms per one unit produced." Pick the *most relatable* activity per duration band for the headline (short → songs/coffees; medium → episodes/podcasts; long → movies/album-binges/distance), and show the full set on the Library tab. All on-device, no network.

**Starter set (~10 activities):**

| id | label | one unit ≈ | kind | sample copy |
|---|---|---|---|---|
| `song` | songs | 3.5 min | count | "≈ 7 songs 🎵" |
| `coffee` | coffees brewed | 4 min | count | "≈ 3 coffees ☕" |
| `tiktok` | short videos | 1 min | count | "≈ 22 short videos 📱" |
| `sitcom_episode` | sitcom episodes | 22 min | count | "≈ 2 sitcom episodes 📺" |
| `podcast_segment` | podcast segments | 30 min | count | "≈ 1 podcast segment 🎙️" |
| `tv_drama` | drama episodes | 45 min | count | "≈ 1 drama episode 📺" |
| `movie` | movies | 120 min | count | "≈ 1 movie 🎬" |
| `album` | album listens | 42 min | count | "≈ 1 album 💿" |
| `walk_km` | km walked | 12 min/km | rate | "≈ 1.5 km walked 🚶" |
| `read_pages` | book pages | 2 min/page | rate | "≈ 11 pages 📖" |
| `power_nap` | power naps | 20 min | count | "≈ 1 power nap 😴" |

```ts
const ACTIVITIES: Activity[] = [
  { id:'sitcom_episode', label:'sitcom episodes', singular:'sitcom episode',
    unitMs: 22*60_000, kind:'count', emoji:'📺',
    copy:(n)=>`≈ ${n} sitcom episode${n===1?'':'s'} 📺` },
  // …rest…
];

function insightsFor(durationMs: number): Insight[] {
  return ACTIVITIES.map(a => {
    const q = Math.max(1, Math.round(durationMs / a.unitMs));
    return { activityId: a.id, quantity: q, text: a.copy(q) };
  });
}
function headline(durationMs: number): Insight { /* pick band-appropriate activity */ }
```

**Dashboard copy examples:**
- Per-wait (stop sheet): *"You waited 47 min — that's ≈ 2 sitcom episodes 📺."*
- Monthly headline: *"4h 20m of waiting this month — about 2 movies 🎬 you could've watched."*
- Library all-time: *"Lifetime waiting: 11 km walked 🚶 · 38 songs 🎵 · 4 movies 🎬."*

Units are configurable constants → easy to tune copy without touching logic.

---

## 8. Offline Storage Plan + Widget Read Path

**Two stores, clear ownership:**
- **expo-sqlite (app-private documents dir):** all finished `WaitEvent` rows + nothing the widget reads. WAL on. `PRAGMA user_version` step-migrations. Monthly aggregation in SQL:
  ```sql
  SELECT strftime('%Y-%m', startedAtWall/1000, 'unixepoch', 'localtime') AS month,
         COUNT(*) AS sessions, SUM(durationMs) AS totalMs
  FROM waits GROUP BY month ORDER BY month DESC;
  ```
  **Never** point the DB at the App Group container (`0xDEAD10CC` watchdog risk).
- **MMKV / shared container:** `Settings` + the tiny `WidgetSharedState` blob.

**How each widget reads shared state:**
- **iOS:** the app writes via `@bacons/apple-targets` `ExtensionStorage('group.<id>').set(...)`; the widget's `TimelineProvider` reads the same `UserDefaults(suiteName:)` keys. App→widget redraw via `ExtensionStorage.reloadWidget()` / `reloadAllTimelines()`. Watch type coercion across the JS/Swift boundary (epoch as `Double`, seconds vs ms).
- **Android:** the app and the Headless task both read/write MMKV (and, for native Chronometer, the same values mirrored into SharedPreferences the RemoteViews layout reads). App→widget redraw via `requestWidgetUpdate()`.

**Consistency rule:** every transition (start/pause/resume/stop) updates **both** the active record *and* the shared blob atomically from the app; widget-driven writes are reconciled into Zustand (and, on stop, into SQLite) when the app next foregrounds. Guard writes so the single-active-wait invariant holds under rapid taps.

---

## 9. Milestone Roadmap

Legend: **DC** = requires custom dev client / EAS build (not Expo Go).

| Milestone | Scope | Expo Go? |
|---|---|---|
| **M1 — Core app + storage** | Scaffold SDK 56 + expo-router tabs. Zustand timer store + timestamp math (`accumulatedMs + now−startedAt`). Home (start/pause/resume/stop), Stop & Label sheet, expo-sqlite schema + migrations + writes, History list. | ✅ Most logic testable in Expo Go; **MMKV needs DC**. Stub MMKV with an in-memory shim for Expo Go iteration. |
| **M2 — Dashboard + insights** | SQL monthly aggregation, gifted-charts bar + donut, InsightsEngine + Library tab, headline copy, Settings (reminder interval, default category, units, export/wipe). | ✅ Pure JS — fully Expo Go-testable. |
| **M3 — iOS widget** | `@bacons/apple-targets` `widget` target, App Group + entitlements (both targets), `_shared` AppIntents (Start/Pause/Resume) + WidgetBundle, SwiftUI layout with `Text(timerInterval:)`, `ExtensionStorage` wiring, AppState reconciliation. | ❌ **DC required.** `expo prebuild -p ios --clean` + EAS/dev build. Test on real iOS 17+ hardware. |
| **M4 — Android widget** | `react-native-android-widget` plugin + widget UI, `registerWidgetTaskHandler` in `index.js`, MMKV shared writes, `requestWidgetUpdate`. **Ship "soft" timer (Option A).** | ❌ **DC required.** Test on real OEM devices (Samsung/Xiaomi). |
| **M5 — Notifications + polish** | Single repeating `TIME_INTERVAL` reminder, Android channel + `POST_NOTIFICATIONS`, cancel-on-stop QA (`getAllScheduledNotificationsAsync`), cold-launch tap handling, haptics, empty states, onboarding, a11y. *(Fast-follow: Android native Chronometer live tick — Option B — behind a flag.)* | ❌ **DC required** for reliable notification + widget testing on device. |

**Dev-velocity tip:** build the active-timer logic and dashboard against an MMKV shim so M1–M2 stay in Expo Go; switch to the custom dev client only at M3 when native widgets enter. Keep a JS-only widget *preview* component so widget UI can be iterated without a rebuild each time.

---

## 10. Top Risks, Mitigations & Open Decisions

**Risks & mitigations**
1. **Android true live-tick is the single biggest cost/risk** (no Chronometer primitive, 30-min JS cap, native plugin + reboot recompute + OEM throttling). → *Mitigate:* ship the static "waiting since" fallback (Option A) as the guaranteed baseline; gate the native Chronometer behind a flag as a fast-follow.
2. **Widget→app state divergence** (presses not pushed live). → *Mitigate:* mandatory `AppState 'active'` reconciliation; idempotent intents; single-active-wait write guard.
3. **No background JS timekeeping** (iOS suspends JS ~30 s; killed on swipe-away). → *Mitigate:* never `setInterval` as source of truth; always recompute from `startedAtWall` (wall-clock survives reboot; avoid uptime clocks except as the Android Chronometer base, which you recompute on boot).
4. **App Group / entitlement misconfig** → silent `nil` UserDefaults / blank widget. → *Mitigate:* identical group id on both targets, provisioned in the portal; smoke-test read/write early in M3.
5. **OEM battery managers** delay/kill Android headless tasks + notifications when force-stopped. → *Mitigate:* set expectations in copy; rely on widget self-tick (or static anchor) for the visible clock so drift never corrupts displayed duration.
6. **Apple widget reload budget / review pushback** for over-interactive widgets. → *Mitigate:* reload only on discrete transitions; never reload for ticking (the `Text(timerInterval:)` handles per-second display).
7. **Toolchain coupling & rebuild churn** (Xcode/macOS/CocoaPods/Node versions; every native dep bump → fresh DC build). → *Mitigate:* pin versions, document the matrix, rebuild deliberately, match CI macOS images.
8. **iOS notification cold-launch taps** silently break labeling. → *Mitigate:* top-level listener + `getLastNotificationResponseAsync()` at startup.
9. **`0xDEAD10CC` if SQLite is shared.** → *Mitigate:* DB stays app-private; only the tiny blob goes in shared storage.

**Open decisions for the user**
- **iOS minimum:** target **iOS 17+** for interactive buttons (cleanest), or support iOS 16 with a tap-to-open fallback widget? (Recommend 17+.)
- **Android live tick:** accept the **static "waiting since" widget** at launch (cheap, reliable) and add the native Chronometer later — or invest in the native plugin upfront? (Recommend static first.)
- **Pause semantics for insights:** does `durationMs` exclude paused time (recommended; `pausedMs` tracked separately) or count wall-clock start→stop?
- **Reminder at t=0:** fire an immediate "tracking started" ping, or first nudge only at +10 min? (Recommend +10 min only.)
- **Widget config plugin:** `@bacons/apple-targets` (my pick) vs Expo's first-party `expo` widgets module for iOS — confirm before M3.
- **Activity copy tone & default unit system** (metric/imperial default) — quick product call before M2 copy is finalized.

---

**Effort summary (honest):** M1–M2 are straightforward RN/Expo work, fully Expo-Go-iterable (with an MMKV shim). M3 (iOS widget) is real but well-trodden native work (~3–4 days incl. provisioning). M4 (Android buttons + soft timer) is ~2–3 days. The Android *true live tick* is the only genuinely premium item (~4–6 extra days + cross-OEM testing) and has a fully acceptable fallback. Notifications (M5) are low-risk thanks to the single-repeating-trigger design.
