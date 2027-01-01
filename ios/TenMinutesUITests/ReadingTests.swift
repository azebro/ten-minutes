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
    XCTAssertEqual(app.buttons.count, 2)  // Back and Share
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
