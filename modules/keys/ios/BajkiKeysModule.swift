import ExpoModulesCore
import UIKit

/**
 * Hardware keyboard keys for the reader (the iPad app on Apple Silicon Macs, iPads with a keyboard): the arrows,
 * space, return and escape, reported to JS as `onKey` { key }. It only listens: the key still goes on to UIKit,
 * nothing is typed or blocked. React Native has no key events on iOS, so the app's `sendEvent` is observed once
 * (a method swizzle on UIApplication, installed when JS first listens).
 */
public class BajkiKeysModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BajkiKeys")
    Events("onKey")

    OnStartObserving {
      KeyTap.install()
      KeyTap.listener = { [weak self] key in
        self?.sendEvent("onKey", ["key": key])
      }
    }
    OnStopObserving {
      KeyTap.listener = nil
    }
  }
}

enum KeyTap {
  static var listener: ((String) -> Void)?
  private static var installed = false

  static func install() {
    guard !installed else { return }
    installed = true
    DispatchQueue.main.async {
      guard
        let original = class_getInstanceMethod(UIApplication.self, #selector(UIApplication.sendEvent(_:))),
        let replacement = class_getInstanceMethod(UIApplication.self, #selector(UIApplication.bajki_sendEvent(_:)))
      else { return }
      method_exchangeImplementations(original, replacement)
    }
  }

  static func handle(_ event: UIEvent) {
    guard let listener, let presses = event as? UIPressesEvent else { return }
    for press in presses.allPresses where press.phase == .began {
      guard let code = press.key?.keyCode, let name = name(of: code) else { continue }
      listener(name)
    }
  }

  private static func name(of code: UIKeyboardHIDUsage) -> String? {
    switch code {
    case .keyboardLeftArrow: return "left"
    case .keyboardRightArrow: return "right"
    case .keyboardUpArrow: return "up"
    case .keyboardDownArrow: return "down"
    case .keyboardSpacebar: return "space"
    case .keyboardReturnOrEnter, .keypadEnter: return "enter"
    case .keyboardEscape: return "escape"
    default: return nil
    }
  }
}

extension UIApplication {
  @objc func bajki_sendEvent(_ event: UIEvent) {
    KeyTap.handle(event)
    // swapped: this calls the original sendEvent
    bajki_sendEvent(event)
  }
}
