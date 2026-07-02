import WidgetKit
import SwiftUI
import AppIntents

// MARK: - View

@available(iOS 17.0, *)
struct TrackYourLateWidgetView: View {
    let entry: WaitEntry

    private var snap: Shared.Snapshot { entry.snapshot }

    private var accent: Color {
        if !snap.isActive { return Color(red: 0.96, green: 0.62, blue: 0.04) } // #F59E0B
        return snap.isPaused
            ? Color(red: 0.98, green: 0.75, blue: 0.14)  // #FBBF24
            : Color(red: 0.20, green: 0.83, blue: 0.60)  // #34D399
    }

    // Anchor date for Text(timerInterval:) — maps live elapsed onto a date so the
    // clock counts UP, self-ticking with no timeline churn.
    private var clockStart: Date {
        let elapsed = Shared.liveElapsedMs(snap, now: Date().timeIntervalSince1970 * 1000)
        return Date().addingTimeInterval(-elapsed / 1000.0)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("⏳ Track Your Late")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(Color(white: 0.61))
                Spacer()
                Circle().fill(accent).frame(width: 8, height: 8)
            }

            Text(snap.isActive ? snap.label : "Not waiting")
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(Color(white: 0.82))
                .lineLimit(1)

            if snap.isActive && !snap.isPaused {
                Text(timerInterval: clockStart...Date.distantFuture, countsDown: false)
                    .font(.system(size: 30, weight: .heavy, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(.white)
                    .lineLimit(1)
            } else {
                Text(formatClock(Shared.liveElapsedMs(snap, now: Date().timeIntervalSince1970 * 1000)))
                    .font(.system(size: 30, weight: .heavy, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(.white)
                    .lineLimit(1)
            }

            buttons
        }
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(Color(red: 0.063, green: 0.067, blue: 0.078), for: .widget) // #101114
    }

    @ViewBuilder
    private var buttons: some View {
        HStack(spacing: 8) {
            if !snap.isActive {
                Button(intent: StartWaitIntent()) {
                    Text("▶  Start").widgetBtn(Color(red: 0.13, green: 0.77, blue: 0.37)) // #22C55E
                }
                .buttonStyle(.plain)
            } else {
                if snap.isPaused {
                    Button(intent: ResumeWaitIntent()) {
                        Text("▶  Resume").widgetBtn(Color(red: 0.13, green: 0.77, blue: 0.37))
                    }
                    .buttonStyle(.plain)
                } else {
                    Button(intent: PauseWaitIntent()) {
                        Text("❚❚  Pause").widgetBtn(Color(red: 0.96, green: 0.62, blue: 0.04)) // #F59E0B
                    }
                    .buttonStyle(.plain)
                }
                Button(intent: StopWaitIntent()) {
                    Text("■").widgetBtn(Color(red: 0.94, green: 0.27, blue: 0.27), fixed: true) // #EF4444
                }
                .buttonStyle(.plain)
            }
        }
    }
}

// MARK: - Helpers

private func formatClock(_ ms: Double) -> String {
    let total = max(0, Int(ms / 1000))
    let h = total / 3600, m = (total % 3600) / 60, s = total % 60
    return h > 0
        ? String(format: "%d:%02d:%02d", h, m, s)
        : String(format: "%02d:%02d", m, s)
}

private extension View {
    func widgetBtn(_ bg: Color, fixed: Bool = false) -> some View {
        self
            .font(.system(size: 14, weight: .bold))
            .foregroundColor(.white)
            .frame(maxWidth: fixed ? nil : .infinity)
            .padding(.horizontal, fixed ? 14 : 0)
            .padding(.vertical, 10)
            .background(bg)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

// MARK: - Widget

@available(iOS 17.0, *)
struct TrackYourLateWidget: Widget {
    static let kind = "TrackYourLateWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Self.kind, provider: WaitProvider()) { entry in
            TrackYourLateWidgetView(entry: entry)
        }
        .configurationDisplayName("Track Your Late")
        .description("Start, pause, and stop your wait from the home screen.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Bundle (@main)

@available(iOS 17.0, *)
@main
struct TrackYourLateWidgetBundle: WidgetBundle {
    var body: some Widget {
        TrackYourLateWidget()
    }
}
