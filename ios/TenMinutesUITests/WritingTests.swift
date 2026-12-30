import XCTest

final class WritingTests: AppTestCase {
  private let sections = [
    ("My main concern today", "The one thing you most want help with"),
    ("What's happening and since when", "When it started, how often, what changes it"),
    ("What I've already tried", "Medicines, rest, heat or ice. Did anything help?"),
    ("Questions I want to ask", "The one that matters most first"),
    ("What I'd like to leave with", "A test, a plan, or just an answer"),
  ]

  @MainActor
  func testANewNoteIsSavedAsItIsTypedAndFoundAfterARestart() {
    let app = launch()
    XCTAssert(app.staticTexts["No appointments yet"].waitForExistence(timeout: 5))
    XCTAssert(app.staticTexts["Your notes stay on this iPhone and in its backups."].exists)

    app.buttons["New appointment"].tap()
    let fields = app.textViews.allElementsBoundByIndex
    XCTAssertEqual(fields.map(\.label), sections.map(\.0))
    XCTAssertEqual(fields.map { $0.value as? String }, sections.map(\.1))
    XCTAssertFalse(app.staticTexts["Saved"].exists)

    let text = "Headaches that wake me at night 🌙\nWorse lying down"
    let concern = app.textViews["My main concern today"]
    concern.tap()
    concern.typeText(text)
    XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 2))

    app.terminate()
    app.launch()
    let row = app.buttons.element(containing: "Headaches that wake me at night 🌙 Worse lying down")
    XCTAssert(row.waitForExistence(timeout: 5))
    let today = Date.now.formatted(
      .dateTime.day().month().year().locale(Locale(identifier: "en_GB")))
    XCTAssert(row.label.contains(today))
    row.tap()
    XCTAssertEqual(concern.value as? String, text)
    XCTAssert(app.staticTexts["Saved"].exists)
  }

  @MainActor
  func testATitleContinuesTheTextAndATapInTheTextMovesTheCursor() throws {
    try store(["concern": "Knee"])
    let app = launch()
    app.buttons.element(containing: "Knee").tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText(" pain")
    let concern = app.textViews["My main concern today"]
    XCTAssertEqual(concern.value as? String, "Knee pain")

    let startOfText = concern.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: 18, dy: 16))
    startOfText.tap()
    app.typeText("My ")
    XCTAssertEqual(concern.value as? String, "My Knee pain")
  }

  @MainActor
  func testTheLineBeingWrittenIsVisibleInLandscapeAtTheLargestTextSize() {
    XCUIDevice.shared.orientation = .landscapeLeft
    defer { XCUIDevice.shared.orientation = .portrait }
    let app = launch(
      "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL")
    app.buttons["New appointment"].tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText("Knee pain")
    let bar = app.navigationBars.firstMatch
    XCTAssert(bar.staticTexts["Saved"].waitForExistence(timeout: 2))
    XCTAssert(bar.buttons["Read"].isHittable)

    let field = app.textViews["My main concern today"]
    XCTAssert(field.showsText)
    XCTAssertGreaterThanOrEqual(field.frame.minY, bar.frame.maxY)
    XCTAssertLessThanOrEqual(field.frame.maxY, app.keyboards.firstMatch.frame.minY)
  }

  @MainActor
  func testAnUnfinishedWordIsStoredWhenTheAppLeavesTheScreen() throws {
    let app = launch()
    try Data().write(to: folder)  // A file in place of the folder blocks every save.
    app.buttons["New appointment"].tap()
    let concern = app.textViews["My main concern today"]
    concern.tap()
    concern.typeText("I have a headac")
    let tryAgain = app.buttons["Try again"]
    XCTAssert(tryAgain.waitForExistence(timeout: 2))
    tryAgain.tap()

    // "Try again" has failed too, and no other save is waiting. Now only leaving the app
    // can store the text.
    try FileManager.default.removeItem(at: folder)
    XCUIDevice.shared.press(.home)
    let isStored = NSPredicate { [folder] _, _ in
      let files = try? FileManager.default.contentsOfDirectory(atPath: folder.path)
      return files?.contains { $0.hasSuffix(".json") } ?? false
    }
    wait(for: [expectation(for: isStored, evaluatedWith: nil)], timeout: 5)

    app.terminate()
    app.launch()
    let row = app.buttons.element(containing: "I have a headac")
    XCTAssert(row.waitForExistence(timeout: 5))
    row.tap()
    // Not "headache", which iOS may suggest while the word is unfinished.
    XCTAssertEqual(concern.value as? String, "I have a headac")
  }

  @MainActor
  func testTextThatCannotBeStoredIsKeptAndCanBeTriedAgain() throws {
    let app = launch()
    try Data().write(to: folder)
    app.buttons["New appointment"].tap()
    let concern = app.textViews["My main concern today"]
    concern.tap()
    concern.typeText("Knee pain")
    XCTAssert(app.staticTexts["Not saved"].waitForExistence(timeout: 2))
    XCTAssertFalse(app.staticTexts["Saved"].exists)

    app.navigationBars.buttons["Appointments"].tap()
    app.buttons.element(containing: "Knee pain").tap()
    XCTAssertEqual(concern.value as? String, "Knee pain")
    XCTAssert(app.staticTexts["Not saved"].exists)

    try FileManager.default.removeItem(at: folder)
    let tryAgain = app.buttons["Try again"]
    XCTAssertGreaterThanOrEqual(tryAgain.frame.height, 44)
    tryAgain.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.05)).tap()
    XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 2))
    XCTAssertFalse(app.staticTexts["Not saved"].exists)
    app.terminate()
    app.launch()
    XCTAssert(app.buttons.element(containing: "Knee pain").waitForExistence(timeout: 5))
  }

  @MainActor
  func testTextThatCannotBeStoredIsTriedAgainWhenTheAppIsOpenedAgain() throws {
    let app = launch()
    try Data().write(to: folder)
    app.buttons["New appointment"].tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText("Knee pain")
    XCTAssert(app.staticTexts["Not saved"].waitForExistence(timeout: 2))

    XCUIDevice.shared.press(.home)
    try FileManager.default.removeItem(at: folder)
    app.activate()
    XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 2))
  }

  @MainActor
  func testABlankNewNoteIsNotKeptButAnEmptiedNoteIs() {
    let app = launch()
    app.buttons["New appointment"].tap()
    app.navigationBars.buttons["Appointments"].tap()
    XCTAssert(app.staticTexts["No appointments yet"].waitForExistence(timeout: 2))

    app.buttons["New appointment"].tap()
    let concern = app.textViews["My main concern today"]
    concern.tap()
    concern.typeText("Knee")
    app.navigationBars.buttons["Appointments"].tap()
    app.buttons.element(containing: "Knee").tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 4))
    app.navigationBars.buttons["Appointments"].tap()
    XCTAssert(app.buttons.element(containing: "No text").waitForExistence(timeout: 2))
  }

  @MainActor
  func testANoteThatCannotBeReadIsReported() throws {
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data("not a note".utf8).write(to: folder.appending(path: "\(UUID().uuidString).json"))
    let app = launch()
    let message = """
      Some appointments can't be read. They are still on this iPhone and have not been changed.
      """
    XCTAssert(app.staticTexts[message].waitForExistence(timeout: 5))
    XCTAssertFalse(app.staticTexts["No appointments yet"].exists)
    XCTAssert(app.buttons["New appointment"].isHittable)
  }
}
