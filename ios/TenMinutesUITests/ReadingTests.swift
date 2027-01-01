import XCTest

final class ReadingTests: AppTestCase {
  @MainActor
  func testReadingShowsWhatWasWrittenInOrderAndNothingElse() throws {
    try store([
      "outcome": "A plan for the nights",
      "concern": "Headaches that wake me at night",
      "happening": " \n",
      "questions": "Could it be the new tablets?\n\n  Do I need any tests? 🌙",
    ])
    let app = launch()
    app.buttons.element(containing: "Headaches").tap()
    app.buttons["Read"].tap()

    let title = app.navigationBars.staticTexts["Started 26 Dec 2026"]
    XCTAssert(title.appears())
    XCTAssertEqual(
      app.scrollViews.firstMatch.staticTexts.allElementsBoundByIndex
        .sorted { $0.frame.minY < $1.frame.minY }.map(\.label),
      [
        "My main concern today", "Headaches that wake me at night",
        "Questions I want to ask", "Could it be the new tablets?", "  Do I need any tests? 🌙",
        "What I'd like to leave with", "A plan for the nights",
        "Patient's own notes. Not medical advice.",
      ])
    XCTAssertEqual(app.buttons.count, 3)  // Back, Share and "Write what was agreed"
    XCTAssert(app.buttons["Share"].isHittable)
    XCTAssertEqual(app.textViews.count, 0)
    XCTAssertEqual(app.keyboards.count, 0)
    let outcome = app.staticTexts["A plan for the nights"]
    waitUntilStill()
    XCTAssert(outcome.showsText)
    XCTAssertGreaterThan(outcome.frame.height, 26)  // One line of 22-point text.

    app.navigationBars.buttons.firstMatch.tap()
    XCTAssert(app.textViews["My main concern today"].appears())
  }

  @MainActor
  func testWhatWasAgreedIsWrittenRightAfterReading() throws {
    try store([
      "concern": "Headaches", "happening": String(repeating: "Every night.\n", count: 30),
      "agreed": "Blood test on Monday",
    ])
    let app = launch()
    app.buttons.element(containing: "Headaches").tap()
    app.buttons["Read"].tap()
    let button = app.buttons["Write what was agreed"]
    XCTAssert(button.appears())
    XCTAssertGreaterThan(
      button.frame.minY, app.staticTexts["Patient's own notes. Not medical advice."].frame.maxY)
    button.tap()
    app.typeText(", back in 2 weeks")
    let agreed = app.textViews["What was agreed"]
    XCTAssertEqual(agreed.value as? String, "Blood test on Monday, back in 2 weeks")
    waitUntilStill()
    XCTAssert(agreed.showsText)
    XCTAssertGreaterThanOrEqual(agreed.frame.minY, app.navigationBars.firstMatch.frame.maxY)
    XCTAssertLessThanOrEqual(agreed.frame.maxY, app.keyboards.firstMatch.frame.minY)

    // The cursor goes to the end again, wherever it was before.
    agreed.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 18, dy: 16)).tap()
    app.typeText("1. ")
    XCTAssertEqual(agreed.value as? String, "1. Blood test on Monday, back in 2 weeks")
    app.buttons["Read"].tap()
    button.tap()
    app.typeText(".")
    let text = "1. Blood test on Monday, back in 2 weeks."
    XCTAssertEqual(agreed.value as? String, text)
    XCTAssert(app.staticTexts["Saved"].appears())

    app.buttons["Read"].tap()
    XCTAssert(app.staticTexts[text].appears())
    button.tap()
    XCTAssert(agreed.appears())
    app.navigationBars.buttons.firstMatch.tap()
    XCTAssert(app.buttons["New appointment"].appears())
    app.terminate()
    app.launch()
    app.buttons.element(containing: "Headaches").tap()
    XCTAssert(agreed.appears())
    XCTAssertEqual(agreed.value as? String, text)
  }

  @MainActor
  func testReadingShowsTheLatestTextEvenIfItIsNotSaved() throws {
    let app = launch()
    try Data().write(to: folder)  // A file in place of the folder blocks every save.
    app.buttons["New appointment"].tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText("Knee pain")
    XCTAssert(app.staticTexts["Not saved"].appears())
    app.typeText(" on the stairs")
    app.buttons["Read"].tap()
    XCTAssert(app.staticTexts["Knee pain on the stairs"].appears())
  }
}
