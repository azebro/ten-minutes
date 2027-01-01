import XCTest

/// Gives every test a folder of its own for notes, so that it starts without any.
class AppTestCase: XCTestCase {
  let folder = URL.temporaryDirectory.appending(
    path: UUID().uuidString, directoryHint: .isDirectory)
  /// A test can move the app to another time zone here.
  var calendar = Calendar(identifier: .gregorian)
  private var stored = 0.0

  override func setUp() {
    continueAfterFailure = false
  }

  override func tearDown() {
    try? FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
    try? FileManager.default.removeItem(at: folder)
  }

  @MainActor
  func launch(_ arguments: String...) -> XCUIApplication {
    let app = XCUIApplication()
    app.launchArguments = ["-notesFolder", folder.path] + arguments
    app.launchEnvironment["TZ"] = calendar.timeZone.identifier
    app.launch()
    return app
  }

  /// Waits until nothing on the screen moves, such as a screen that is sliding in.
  @MainActor
  func waitUntilStill() {
    var picture = XCUIScreen.main.screenshot().pngRepresentation
    for _ in 1...30 {
      let next = XCUIScreen.main.screenshot().pngRepresentation
      if next == picture { return }
      picture = next
    }
  }

  /// Stores a note from 26 December 2026, or My details, as the app would, with the names it
  /// uses for the sections. Each is a second newer than the one before, so that their order is
  /// known. A note can have an appointment at 10:30 on a day.
  func store(
    _ texts: [String: String], as kind: String = "note", on day: DateComponents? = nil
  ) throws {
    let id = UUID().uuidString
    let noon = DateComponents(calendar: calendar, year: 2026, month: 12, day: 26, hour: 12)
    stored += 1
    let created = noon.date!.timeIntervalSinceReferenceDate + stored
    var note: [String: Any] = [
      "id": id, "created": created, "changed": created, "texts": texts,
    ]
    if let day {
      note["appointment"] = [
        "year": day.year!, "month": day.month!, "day": day.day!, "hour": 10, "minute": 30,
      ]
    }
    let file: [String: Any] = ["version": day == nil ? 1 : 2, kind: note]
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try JSONSerialization.data(withJSONObject: file)
      .write(to: folder.appending(path: "\(id).json"))
  }

  /// A day, counted from today.
  func day(_ distance: Int) -> DateComponents {
    calendar.dateComponents(
      [.year, .month, .day], from: calendar.date(byAdding: .day, value: distance, to: .now)!)
  }
}

extension XCUIElement {
  /// Waits longer than anything should take, because a busy Mac can be very slow. Only
  /// `testANewNoteIsSavedAsItIsTypedAndFoundAfterARestart` has a strict limit.
  func appears() -> Bool {
    waitForExistence(timeout: 20)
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
