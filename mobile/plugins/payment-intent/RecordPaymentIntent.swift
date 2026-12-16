import AppIntents
import Foundation

// 키 · 알림 이름은 modules/payment-capture/ios/ShortcutInboxModule.swift 와 같아야 한다.
enum ShortcutInbox {
  static let key = "moneyminder.shortcutInbox"
  static let changed = Notification.Name("MoneyMinderShortcutInboxChanged")
  static let limit = 200

  static func append(_ text: String) {
    let defaults = UserDefaults.standard
    var items = defaults.array(forKey: key) as? [[String: Any]] ?? []
    items.append(["text": text, "at": Date().timeIntervalSince1970 * 1000])
    defaults.set(Array(items.suffix(limit)), forKey: key)
    NotificationCenter.default.post(name: changed, object: nil)
  }
}

struct RecordPaymentIntent: AppIntent {
  static let title: LocalizedStringResource = "머니마인더에 결제 기록"
  static let description = IntentDescription("카드 결제 문자나 알림 내용을 머니마인더 내역으로 보내요. 앱을 열면 기록돼요.")
  static let openAppWhenRun = false

  @Parameter(title: "결제 문자")
  var text: String

  static var parameterSummary: some ParameterSummary {
    Summary("\(\.$text) 머니마인더에 기록")
  }

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !body.isEmpty else { return .result(dialog: "받은 내용이 없어요") }

    ShortcutInbox.append(body)
    return .result(dialog: "결제를 받았어요")
  }
}

struct MoneyMinderShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: RecordPaymentIntent(),
      phrases: ["\(.applicationName)에 결제 기록"],
      shortTitle: "결제 기록",
      systemImageName: "creditcard"
    )
  }
}
