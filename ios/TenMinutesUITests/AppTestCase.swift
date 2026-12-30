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
