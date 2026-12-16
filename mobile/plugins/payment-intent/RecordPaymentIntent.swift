import AppIntents
import Foundation

// 키 · 알림 이름은 modules/payment-capture/ios/ShortcutInboxModule.swift 와 같아야 한다.
enum ShortcutInbox {
  static let key = "moneyminder.shortcutInbox"
  static let changed = Notification.Name("MoneyMinderShortcutInboxChanged")
  static let limit = 200

  static func append(_ text: String, app: String?) {
    let defaults = UserDefaults.standard
    var items = defaults.array(forKey: key) as? [[String: Any]] ?? []
    var item: [String: Any] = ["text": text, "at": Date().timeIntervalSince1970 * 1000]
    if let app { item["app"] = app }
    items.append(item)
    defaults.set(Array(items.suffix(limit)), forKey: key)
    NotificationCenter.default.post(name: changed, object: nil)
  }
}

// rawValue 는 src/features/capture/model/patterns.ts 의 IssuerId 와 같아야 한다.
enum PaymentApp: String, AppEnum {
  case shinhan, kb, hyundai, samsung, lotte, hana, woori, bc, nh, toss, kakaopay, kakaobank, naverpay

  static let typeDisplayRepresentation: TypeDisplayRepresentation = "카드 앱"
  static let caseDisplayRepresentations: [PaymentApp: DisplayRepresentation] = [
    .shinhan: "신한카드 · 신한 SOL페이",
    .kb: "KB국민카드 · KB Pay",
    .hyundai: "현대카드",
    .samsung: "삼성카드",
    .lotte: "롯데카드",
    .hana: "하나카드",
    .woori: "우리카드",
    .bc: "BC카드 · 페이북",
    .nh: "NH농협카드",
    .toss: "토스",
    .kakaopay: "카카오페이",
    .kakaobank: "카카오뱅크",
    .naverpay: "네이버페이",
  ]
}

struct RecordPaymentIntent: AppIntent {
  static let title: LocalizedStringResource = "머니마인더에 결제 기록"
  static let description = IntentDescription("카드 결제 문자나 알림 내용을 머니마인더 내역으로 보내요. 앱을 열면 기록돼요.")
  static let openAppWhenRun = false

  // 자동화의 「단축어 입력」(받은 문자 · 알림)이 저절로 들어오게 한다. 사용자가 입력을 고르지 않아도 된다.
  @Parameter(title: "결제 문자 · 알림", inputConnectionBehavior: .connectToPreviousIntentResult)
  var text: String

  @Parameter(title: "카드 앱", description: "알림 본문에 카드사 이름이 없을 때 골라요")
  var app: PaymentApp?

  static var parameterSummary: some ParameterSummary {
    Summary("\(\.$text) 머니마인더에 기록") {
      \.$app
    }
  }

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !body.isEmpty else { return .result(dialog: "받은 내용이 없어요") }

    ShortcutInbox.append(body, app: app?.rawValue)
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
