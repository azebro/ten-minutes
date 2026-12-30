import XCTest

/// Gives every test a folder of its own for notes, so that it starts without any.
class AppTestCase: XCTestCase {
  let folder = URL.temporaryDirectory.appending(
    path: UUID().uuidString, directoryHint: .isDirectory)

  override func setUp() {
    continueAfterFailure = false
  }

  override func tearDown() {
    try? FileManager.default.removeItem(at: folder)
  }

  @MainActor
  func launch(_ arguments: String...) -> XCUIApplication {
    let app = XCUIApplication()
    app.launchArguments = ["-notesFolder", folder.path] + arguments
    app.launch()
    return app
  }

  /// Stores a note as the app would, with the names it uses for the sections.
  func store(_ texts: [String: String]) throws {
    let id = UUID().uuidString
    let note: [String: Any] = [
      "version": 1,
      "note": ["id": id, "created": 820_000_000, "changed": 820_000_000, "texts": texts],
    ]
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try JSONSerialization.data(withJSONObject: note)
      .write(to: folder.appending(path: "\(id).json"))
  }
}

extension XCUIElementQuery {
  func element(containing text: String) -> XCUIElement {
    containing(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
  }
}

extension XCUIScreenshotProviding {
  /// Whether text can really be seen. Other checks do not notice a plain view in front of it.
  @MainActor var showsText: Bool {
    let brightness = screenshot().brightness
    return brightness.max()! - brightness.min()! > 100
  }

  @MainActor var isDark: Bool {
    let brightness = screenshot().brightness
    return brightness.reduce(0) { $0 + Int($1) } / brightness.count < 128
  }
}

extension XCUIScreenshot {
  /// Every pixel from 0 (black) to 255 (white).
  fileprivate var brightness: [UInt8] {
    let image = image.cgImage!
    var pixels = [UInt8](repeating: 0, count: image.width * image.height)
    pixels.withUnsafeMutableBytes {
      CGContext(
        data: $0.baseAddress, width: image.width, height: image.height, bitsPerComponent: 8,
        bytesPerRow: image.width, space: CGColorSpaceCreateDeviceGray(),
        bitmapInfo: CGImageAlphaInfo.none.rawValue)!
        .draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    }
    return pixels
  }
}
