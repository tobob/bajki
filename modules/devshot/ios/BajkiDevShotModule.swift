import ExpoModulesCore
import UIKit

/**
 * DEBUG builds only (release builds get empty functions): screenshots of the iPad app on the Mac, where the agent
 * shell has no screen recording and UI tests do not run. `snapshot(name)` draws the key window into a PNG in the
 * app's temporary folder (the app is sandboxed on the Mac) and returns its path,
 * `macWindow(width, height)` asks macOS for that window size (UIWindowSceneGeometryPreferencesMac).
 */
public class BajkiDevShotModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BajkiDevShot")

    AsyncFunction("snapshot") { (name: String) -> String? in
      #if DEBUG
      guard let window = Self.window() else { return nil }
      let path = (NSTemporaryDirectory() as NSString).appendingPathComponent(name)
      let renderer = UIGraphicsImageRenderer(bounds: window.bounds)
      let image = renderer.image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
      guard let data = image.pngData(), (try? data.write(to: URL(fileURLWithPath: path))) != nil else { return nil }
      return path
      #else
      return nil
      #endif
    }.runOnQueue(.main)

    AsyncFunction("macWindow") { (width: Double, height: Double) -> Bool in
      #if DEBUG && os(iOS)
      guard let scene = Self.window()?.windowScene else { return false }
      scene.requestGeometryUpdate(.Mac(systemFrame: CGRect(x: 120, y: 80, width: width, height: height))) { _ in }
      return true
      #else
      return false
      #endif
    }.runOnQueue(.main)
  }

  static func window() -> UIWindow? {
    UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first
  }
}
