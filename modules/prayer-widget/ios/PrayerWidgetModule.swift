import ActivityKit
import ExpoModulesCore
import WatchConnectivity
import WidgetKit

let appGroupIdentifier = "group." + (Bundle.main.bundleIdentifier ?? "no.irn.bonnetid")
  .split(separator: ".").prefix(3).joined(separator: ".")
let snapshotKey = "prayer_snapshot_v1"
private let logKey = "prayer_log_v1"
private let legacyGroupIdentifier = "group.no.irn.bonnetid"

struct PrayerActivityState: Record {
  @Field var locationName: String = ""
  @Field var isoDate: String = ""
  @Field var prayerLabel: String = ""
  @Field var prayerKind: String = ""
  /// Epoch seconds, so no date coercion happens across the bridge.
  @Field var prayerAt: Double = 0
  @Field var windowEnd: Double = 0
  @Field var showMarkButtons: Bool = true
  /// The prayer after this one. An empty kind means there is nothing to fall forward to.
  @Field var nextIsoDate: String = ""
  @Field var nextLabel: String = ""
  @Field var nextKind: String = ""
  @Field var nextAt: Double = 0
  @Field var nextWindowEnd: Double = 0
}

@available(iOS 16.2, *)
private enum ActivityStore {
  static var current: Activity<PrayerActivityAttributes>?
}

public class PrayerWidgetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PrayerWidget")

    Function("setSnapshot") { (json: String) in
      guard let defaults = UserDefaults(suiteName: appGroupIdentifier) else {
        throw AppGroupUnavailableException()
      }
      defaults.set(json, forKey: snapshotKey)
      WidgetCenter.shared.reloadAllTimelines()
      PrayerWatchSync.push()
    }

    Function("getPrayerLog") { () -> String? in
      UserDefaults(suiteName: appGroupIdentifier)?.string(forKey: logKey)
    }

    Function("setPrayerLog") { (json: String) in
      guard let defaults = UserDefaults(suiteName: appGroupIdentifier) else {
        throw AppGroupUnavailableException()
      }
      defaults.set(json, forKey: logKey)
      WidgetCenter.shared.reloadAllTimelines()
    }

    Function("setNotificationQueue") { (json: String) in
      PrayerBackgroundRefresh.setQueue(json)
    }

    Function("readLegacyGroupSnapshot") { () -> String? in
      guard appGroupIdentifier != legacyGroupIdentifier else { return nil }
      return UserDefaults(suiteName: legacyGroupIdentifier)?.string(forKey: snapshotKey)
    }

    Function("markLegacyGroup") { (key: String, at: Double) in
      guard
        appGroupIdentifier != legacyGroupIdentifier,
        let defaults = UserDefaults(suiteName: legacyGroupIdentifier)
      else { return }
      let stored = defaults.string(forKey: logKey)?.data(using: .utf8)
      var log = stored.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } ?? [:]
      log[key] = ["status": NSNull(), "at": at]
      guard
        let data = try? JSONSerialization.data(withJSONObject: log),
        let json = String(data: data, encoding: .utf8)
      else { return }
      defaults.set(json, forKey: logKey)
    }

    Function("readOwnDefaults") { () -> String? in
      guard
        let domain = Bundle.main.bundleIdentifier,
        let stored = UserDefaults.standard.persistentDomain(forName: domain)
      else { return nil }
      let plain = stored.filter { JSONSerialization.isValidJSONObject([$0.value]) }
      guard let data = try? JSONSerialization.data(withJSONObject: plain) else { return nil }
      return String(data: data, encoding: .utf8)
    }

    Function("isTestFlight") { () -> Bool in
      Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt"
    }

    Function("watchStatus") { () -> [String: Bool]? in
      guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return nil }
      return ["paired": WCSession.default.isPaired, "installed": WCSession.default.isWatchAppInstalled]
    }

    Function("hasDynamicIsland") { () -> Bool in
      Self.hasDynamicIsland()
    }

    AsyncFunction("windowGeometry") { () -> [String: Any] in
      let scene = UIApplication.shared.connectedScenes
        .compactMap { $0 as? UIWindowScene }
        .first { $0.activationState == .foregroundActive } ?? UIApplication.shared.connectedScenes
        .compactMap { $0 as? UIWindowScene }.first
      var geometry: [String: Any] = ["rotation": Self.rotation(scene?.effectiveGeometry.interfaceOrientation)]
      if #available(iOS 27.1, *),
         let window = scene?.windows.first(where: \.isKeyWindow),
         let fold = window.reservedRegions(kind: .division).first(where: \.isActive) {
        let frame = fold.frame
        geometry["fold"] = ["x": frame.minX, "y": frame.minY, "width": frame.width, "height": frame.height]
      }
      return geometry
    }.runOnQueue(.main)

    Function("areLiveActivitiesEnabled") { () -> Bool in
      if #available(iOS 16.2, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      return false
    }

    AsyncFunction("startOrUpdateActivity") { (state: PrayerActivityState) in
      guard #available(iOS 16.2, *) else {
        throw LiveActivityUnsupportedException()
      }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else {
        throw LiveActivityDisabledException()
      }

      // The window end doubles as the stale date, so the view flips its copy to "tiden er over"
      // on its own. PrayerBackgroundRefresh ends it once iOS grants the app background time.
      let content = ActivityContent(
        state: state.toContentState(),
        staleDate: Date(timeIntervalSince1970: state.windowEnd),
        relevanceScore: 100
      )

      if let running = Self.runningActivity() {
        await running.update(content)
        ActivityStore.current = running
        PrayerBackgroundRefresh.schedule()
        return
      }

      ActivityStore.current = try Activity.request(
        attributes: PrayerActivityAttributes(locationName: state.locationName),
        content: content,
        pushType: nil
      )
      PrayerBackgroundRefresh.schedule()
    }

    AsyncFunction("endActivity") {
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<PrayerActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      ActivityStore.current = nil
      PrayerBackgroundRefresh.schedule()
    }
  }

  private static func rotation(_ orientation: UIInterfaceOrientation?) -> Double {
    switch orientation {
    case .landscapeRight: return 90
    case .landscapeLeft: return -90
    case .portraitUpsideDown: return 180
    default: return 0
    }
  }

  /// iPhone 14 Pro and every phone after it: model identifiers iPhone15,2 and up, skipping the
  /// plain iPhone 14 pair. The simulator reports its host architecture, so read its own identifier.
  private static func hasDynamicIsland() -> Bool {
    var info = utsname()
    uname(&info)
    let machine = withUnsafePointer(to: &info.machine) { pointer in
      pointer.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) }
    }
    let identifier = machine.hasPrefix("iPhone")
      ? machine
      : ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] ?? machine

    guard identifier.hasPrefix("iPhone") else { return false }
    let numbers = identifier.dropFirst("iPhone".count).split(separator: ",")
    guard
      numbers.count == 2,
      let major = Int(numbers[0]),
      let minor = Int(numbers[1])
    else { return false }

    if major >= 16 { return true }
    return major == 15 && minor >= 2
  }

  /// After a cold start, or after a button on the activity ended it from the app's own process,
  /// the cached handle is stale; ActivityKit is the source of truth.
  @available(iOS 16.2, *)
  private static func runningActivity() -> Activity<PrayerActivityAttributes>? {
    if let cached = ActivityStore.current, cached.activityState == .active {
      return cached
    }
    return Activity<PrayerActivityAttributes>.activities.first { $0.activityState == .active }
  }
}

private extension PrayerActivityState {
  func toContentState() -> PrayerActivityAttributes.ContentState {
    let hasNext = !nextKind.isEmpty
    return PrayerActivityAttributes.ContentState(
      isoDate: isoDate,
      prayerLabel: prayerLabel,
      prayerKind: prayerKind,
      prayerAt: Date(timeIntervalSince1970: prayerAt),
      windowEnd: Date(timeIntervalSince1970: windowEnd),
      showMarkButtons: showMarkButtons,
      nextIsoDate: hasNext ? nextIsoDate : nil,
      nextLabel: hasNext ? nextLabel : nil,
      nextKind: hasNext ? nextKind : nil,
      nextAt: hasNext ? Date(timeIntervalSince1970: nextAt) : nil,
      nextWindowEnd: hasNext ? Date(timeIntervalSince1970: nextWindowEnd) : nil
    )
  }
}

internal final class AppGroupUnavailableException: Exception {
  override var reason: String {
    "App group \(appGroupIdentifier) is not available to this build."
  }
}

internal final class LiveActivityUnsupportedException: Exception {
  override var reason: String {
    "Live Activities require iOS 16.2 or newer."
  }
}

internal final class LiveActivityDisabledException: Exception {
  override var reason: String {
    "Live Activities are turned off for this app in Settings."
  }
}
