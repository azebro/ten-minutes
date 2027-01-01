import XCTest

final class TickingTests: AppTestCase {
  @MainActor
  func testQuestionsAreTickedOffWhileReadingAndStayTicked() throws {
    try store([
      "concern": "Headaches",
      "questions": "Could it be the tablets?\n\nDo I need any tests?\nCould it be the tablets?",
    ])
    let app = launch()
    app.buttons.element(containing: "Headaches").tap()
    app.buttons["Read"].tap()
    let circles = app.switches
    XCTAssert(circles.firstMatch.appears())
    XCTAssertEqual(
      circles.allElementsBoundByIndex.map(\.label),
      ["Could it be the tablets?", "Do I need any tests?", "Could it be the tablets?"])
    XCTAssertEqual(ticks(in: app), ["0", "0", "0"])
    waitUntilStill()
    let frames = circles.allElementsBoundByIndex.map(\.frame)
    XCTAssert(frames.allSatisfy { $0.height >= 44 })
    let words = app.staticTexts["Headaches"].frame

    // The circle and the end of the row belong to the same button.
    tap(circles.element(boundBy: 0), at: 0.02)
    XCTAssertEqual(ticks(in: app), ["1", "0", "1"])
    tap(circles.element(boundBy: 1), at: 0.98)
    XCTAssertEqual(ticks(in: app), ["1", "1", "1"])
    tap(circles.element(boundBy: 2), at: 0.5)
    XCTAssertEqual(ticks(in: app), ["0", "1", "0"])
    waitUntilStill()
    XCTAssertEqual(circles.allElementsBoundByIndex.map(\.frame), frames)
    XCTAssertEqual(app.staticTexts["Headaches"].frame, words)
    XCTAssertEqual(app.keyboards.count, 0)

    app.terminate()
    app.launch()
    app.buttons.element(containing: "Headaches").tap()
    app.staticTexts["Questions I want to ask"].tap()
    app.typeText("\nAnything else?")
    app.buttons["Read"].tap()
    XCTAssert(circles["Anything else?"].appears())
    XCTAssertEqual(ticks(in: app), ["0", "1", "0", "0"])
  }

  @MainActor
  func testATickThatCannotBeStoredIsReportedAndCanBeTriedAgain() throws {
    try store(["questions": "Do I need any tests?"])
    let app = launch()
    app.buttons.element(containing: "Do I need any tests?").tap()
    app.buttons["Read"].tap()
    let question = app.switches["Do I need any tests?"]
    XCTAssert(question.appears())
    XCTAssertFalse(app.buttons["Try again"].exists)

    try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
    question.tap()
    XCTAssert(app.navigationBars.staticTexts["Not saved"].appears())
    XCTAssertEqual(question.value as? String, "1")
    app.buttons["Try again"].tap()
    XCTAssert(app.navigationBars.staticTexts["Not saved"].exists)

    try FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
    app.buttons["Try again"].tap()
    XCTAssert(app.staticTexts["Not saved"].waitForNonExistence(timeout: 20))
    XCTAssertFalse(app.buttons["Try again"].exists)
    XCTAssertFalse(app.staticTexts["Saved"].exists)
    app.terminate()
    app.launch()
    app.buttons.element(containing: "Do I need any tests?").tap()
    app.buttons["Read"].tap()
    XCTAssert(question.appears())
    XCTAssertEqual(question.value as? String, "1")
  }

  @MainActor
  private func ticks(in app: XCUIApplication) -> [String] {
    app.switches.allElementsBoundByIndex.map { $0.value as? String ?? "" }
  }

  @MainActor
  private func tap(_ element: XCUIElement, at part: CGFloat) {
    element.coordinate(withNormalizedOffset: CGVector(dx: part, dy: 0.5)).tap()
  }
}
