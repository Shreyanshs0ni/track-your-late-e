import WidgetKit
import SwiftUI

struct WaitEntry: TimelineEntry {
    let date: Date
    let snapshot: Shared.Snapshot
}

struct WaitProvider: TimelineProvider {
    func placeholder(in context: Context) -> WaitEntry {
        WaitEntry(date: Date(), snapshot: .idle)
    }

    func getSnapshot(in context: Context, completion: @escaping (WaitEntry) -> Void) {
        completion(WaitEntry(date: Date(), snapshot: Shared.read()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WaitEntry>) -> Void) {
        // One entry is enough: the running clock self-ticks via Text(timerInterval:),
        // so no per-second timeline is needed. `.never` means we only refresh when an
        // intent or the app calls WidgetCenter.reloadAllTimelines().
        let entry = WaitEntry(date: Date(), snapshot: Shared.read())
        completion(Timeline(entries: [entry], policy: .never))
    }
}
