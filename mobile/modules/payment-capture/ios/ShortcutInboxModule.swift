import ExpoModulesCore

// 키 · 알림 이름은 plugins/payment-intent/RecordPaymentIntent.swift 와 같아야 한다.
private let inboxKey = "moneyminder.shortcutInbox"
private let inboxChanged = Notification.Name("MoneyMinderShortcutInboxChanged")

public class ShortcutInboxModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("ShortcutInbox")

    Events("onQueued")

    Function("drainQueue") { () -> [[String: Any]] in
      let defaults = UserDefaults.standard
      let items = defaults.array(forKey: inboxKey) as? [[String: Any]] ?? []
      // 꺼내는 사이 단축어가 하나 더 넣었을 수 있다. 읽은 만큼만 지운다.
      let now = defaults.array(forKey: inboxKey) as? [[String: Any]] ?? []
      defaults.set(Array(now.dropFirst(items.count)), forKey: inboxKey)

      return items
    }

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(forName: inboxChanged, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onQueued")
      }
    }

    OnStopObserving {
      if let observer = self.observer {
        NotificationCenter.default.removeObserver(observer)
      }
      self.observer = nil
    }
  }
}
