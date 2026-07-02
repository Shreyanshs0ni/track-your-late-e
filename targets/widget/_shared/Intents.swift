import AppIntents
import WidgetKit
import Foundation

// App Intents bound to the widget's buttons. They mutate the App Group state and
// reload the widget timeline WITHOUT launching the app (no openAppWhenRun). The
// RN app folds changes back in via reconcileFromWidget() on next foreground.
//
// These live in _shared/ so they link into both the widget extension AND the
// main app target (a @bacons/apple-targets requirement; also avoids the iOS
// quirk where a button intent silently fails if its type isn't visible to the
// host app).

private func nowMs() -> Double { Date().timeIntervalSince1970 * 1000 }

@available(iOS 17.0, *)
struct StartWaitIntent: AppIntent {
    static var title: LocalizedStringResource = "Start waiting"

    func perform() async throws -> some IntentResult {
        let now = nowMs()
        Shared.write(Shared.Snapshot(
            isActive: true,
            isPaused: false,
            startedAtWall: now,
            runStartWall: now,
            accumulatedMs: 0,
            label: "Waiting"
        ))
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

@available(iOS 17.0, *)
struct PauseWaitIntent: AppIntent {
    static var title: LocalizedStringResource = "Pause waiting"

    func perform() async throws -> some IntentResult {
        var s = Shared.read()
        guard s.isActive, !s.isPaused, let run = s.runStartWall else { return .result() }
        let now = nowMs()
        s.accumulatedMs += max(0, now - run) // bank the active span
        s.runStartWall = nil
        s.isPaused = true
        Shared.write(s)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

@available(iOS 17.0, *)
struct ResumeWaitIntent: AppIntent {
    static var title: LocalizedStringResource = "Resume waiting"

    func perform() async throws -> some IntentResult {
        var s = Shared.read()
        guard s.isActive, s.isPaused else { return .result() }
        s.runStartWall = nowMs() // re-anchor the running span
        s.isPaused = false
        Shared.write(s)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

@available(iOS 17.0, *)
struct StopWaitIntent: AppIntent {
    static var title: LocalizedStringResource = "Stop waiting"

    func perform() async throws -> some IntentResult {
        let s = Shared.read()
        let now = nowMs()
        if s.isActive {
            // Preserve the duration so the app can record a real wait — it builds
            // a PendingStop from these keys on foreground (no data loss).
            Shared.writePendingStop(
                durationMs: Shared.liveElapsedMs(s, now: now),
                startedAtWall: s.startedAtWall,
                endedAtWall: now
            )
        }
        Shared.write(.idle)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
