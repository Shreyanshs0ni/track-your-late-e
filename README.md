# Track Your Late ⏳

An **offline, on-device** waiting-time tracker for iOS & Android. Start a timer when
the waiting begins, get a gentle "are you still waiting?" nudge, label who took so
long when you stop, and see a monthly dashboard that translates your wasted time into
relatable things you could've done instead ("≈ 2 movies 🎬").

Built with **React Native + Expo (SDK 56)**. All data stays on the device (expo-sqlite).

See [`PLAN.md`](./PLAN.md) for the full architecture, data model, and milestone roadmap.

## Status

| Milestone | Scope | State |
|---|---|---|
| **M1** | Core app: timer (start/pause/resume/stop), Stop-&-Label sheet, SQLite storage, History | ✅ built |
| **M2** | Dashboard (monthly totals + charts), activity-library insights, Settings | ✅ built |
| **M3** | iOS interactive home-screen widget (WidgetKit + App Intents) | ✅ code complete — run `prebuild` + dev build ([runbook](docs/M3-IOS-WIDGET.md)) |
| **M4** | Android interactive home-screen widget (buttons + "waiting since" label) | ✅ code complete — run `prebuild` + dev build ([runbook](docs/M4-ANDROID-WIDGET.md)) |
| **M5** | Notification polish — cold/warm tap routing, opt-in start ping, test reminder | ✅ code complete |
| — | Native Android per-second widget tick | ⏸️ deferred by design (static "Waiting since…" ships; a true tick needs a bespoke native widget — see M4 runbook) |

M1–M2 run in **Expo Go**. M3+ require a custom **dev build** (widgets can't run in Expo Go).

## Run it (M1–M2)

```bash
npm install
npx expo start
```

Then press **`i`** (iOS simulator), **`a`** (Android emulator), or scan the QR code with
**Expo Go** on your phone. Notifications and storage work in Expo Go; the home-screen
widget arrives at M3 with a dev build.

## Project structure

```
src/
  app/                      # expo-router routes
    (tabs)/
      index.tsx             # Home / active timer
      dashboard.tsx         # Stats: monthly totals + category breakdown
      history.tsx           # All logged waits, grouped by day
      library.tsx           # "Your waiting, translated" insights
    settings.tsx            # Reminders, defaults, units, data export/wipe
    stop-label.tsx          # Stop-&-Label modal (category + title)
    _layout.tsx             # Root stack + theme + bootstrap
  components/               # ui kit, charts, category picker, widget preview
  constants/                # color tokens, categories, activity library
  db/                       # expo-sqlite: schema, migrations, queries
  store/                    # zustand: timer, settings, waits (reactive cache over SQLite)
  services/                 # notifications, widget bridge (M3/M4 stub)
  lib/                      # time, insights, stats, haptics, id helpers
  hooks/                    # useNow (foreground tick)
```

## Key design decisions

- **Elapsed time is never a `setInterval`.** It's always recomputed from a persisted
  wall-clock anchor (`startedAt`), so it survives backgrounding, app kill, and reboot.
- **Two stores:** SQLite is the durable record of finished waits; a small Zustand cache
  makes screens reactive. The active timer is persisted (AsyncStorage now; MMKV at M4).
- **Reminders** use a single repeating `TIME_INTERVAL` notification — one of iOS's 64
  slots, repeating forever — so the cap never binds.
- **Insights are pure functions** over duration (`src/lib/insights.ts`), fully offline.
