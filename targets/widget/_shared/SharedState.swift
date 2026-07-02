import Foundation

// Single source of truth for the App Group + the keys mirrored from the RN store.
//
// Booleans are stored as Int 0/1 because @bacons/apple-targets' ExtensionStorage
// has no boolean path on the JS side (set(number) -> setInt; a JS boolean would
// fall through to setObject and corrupt the value). Keep these keys + encodings
// in sync with src/services/widget-bridge.ts.
enum Shared {
    static let appGroup = "group.com.trackyourlate.app"

    enum Key {
        static let isActive = "isActive"            // Int 0/1
        static let isPaused = "isPaused"            // Int 0/1
        static let startedAtWall = "startedAtWall"  // Double (epoch ms)
        static let runStartWall = "runStartWall"    // Double (epoch ms, -1 == null)
        static let accumulatedMs = "accumulatedMs"  // Double (ms)
        static let label = "label"                  // String

        // Widget -> app "Stop" hand-off (drained by reconcileFromWidget on foreground).
        static let pendingStop = "pendingStop"                   // Int 0/1
        static let pendingStopMs = "pendingStopMs"               // Double (ms)
        static let pendingStopStartedAt = "pendingStopStartedAt" // Double (epoch ms)
        static let pendingStopEndedAt = "pendingStopEndedAt"     // Double (epoch ms)
    }

    static var defaults: UserDefaults {
        UserDefaults(suiteName: appGroup) ?? .standard
    }

    // MARK: Live state

    struct Snapshot {
        var isActive: Bool
        var isPaused: Bool
        var startedAtWall: Double
        var runStartWall: Double? // nil when paused / idle
        var accumulatedMs: Double
        var label: String

        static let idle = Snapshot(
            isActive: false, isPaused: false, startedAtWall: 0,
            runStartWall: nil, accumulatedMs: 0, label: "Waiting"
        )
    }

    static func read() -> Snapshot {
        let d = defaults
        let run = d.double(forKey: Key.runStartWall)
        return Snapshot(
            isActive: d.integer(forKey: Key.isActive) == 1,
            isPaused: d.integer(forKey: Key.isPaused) == 1,
            startedAtWall: d.double(forKey: Key.startedAtWall),
            runStartWall: run > 0 ? run : nil,
            accumulatedMs: d.double(forKey: Key.accumulatedMs),
            label: d.string(forKey: Key.label) ?? "Waiting"
        )
    }

    static func write(_ s: Snapshot) {
        let d = defaults
        d.set(s.isActive ? 1 : 0, forKey: Key.isActive)
        d.set(s.isPaused ? 1 : 0, forKey: Key.isPaused)
        d.set(s.startedAtWall, forKey: Key.startedAtWall)
        d.set(s.runStartWall ?? -1, forKey: Key.runStartWall)
        d.set(s.accumulatedMs, forKey: Key.accumulatedMs)
        d.set(s.label, forKey: Key.label)
    }

    // MARK: Stop hand-off

    static func writePendingStop(durationMs: Double, startedAtWall: Double, endedAtWall: Double) {
        let d = defaults
        d.set(1, forKey: Key.pendingStop)
        d.set(durationMs, forKey: Key.pendingStopMs)
        d.set(startedAtWall, forKey: Key.pendingStopStartedAt)
        d.set(endedAtWall, forKey: Key.pendingStopEndedAt)
    }

    // MARK: Elapsed math — mirrors liveElapsedMs() in src/lib/time.ts exactly.

    static func liveElapsedMs(_ s: Snapshot, now: Double) -> Double {
        let running = s.isActive && !s.isPaused && s.runStartWall != nil
        return s.accumulatedMs + (running ? max(0, now - s.runStartWall!) : 0)
    }
}
