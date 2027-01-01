import XCTest

final class DetailsTests: AppTestCase {
  @MainActor
  func testEveryNoteEndsWithTheLatestDetails() throws {
    try store(["concern": "Knee pain", "outcome": "A plan"])
    let app = launch()
    app.buttons["My details"].tap()
    let medicines = app.textViews["My current medicines"]
    let allergies = app.textViews["My allergies"]
    XCTAssert(medicines.appears())
    XCTAssertEqual(
      app.textViews.allElementsBoundByIndex.map(\.label),
      ["My health conditions", "My current medicines", "My allergies"])
    XCTAssertEqual(
      app.textViews.allElementsBoundByIndex.map { $0.value as? String },
      [
        "Such as asthma or high blood pressure", "Name, dose and how often",
        "What you react to, and what happens",
      ])
    XCTAssertFalse(app.staticTexts["Saved"].exists)
    XCTAssertFalse(app.buttons["Read"].exists)
    app.staticTexts["My health conditions"].tap()
    app.typeText("Asthma")
    medicines.tap()
    medicines.typeText("Sertraline 50 mg")
    allergies.tap()
    allergies.typeText("Penicillin (rash)")
    XCTAssert(app.staticTexts["Saved"].appears())

    app.terminate()
    app.launch()
    app.buttons.element(containing: "Knee pain").tap()
    XCTAssertEqual(
      textsWhenReading(in: app),
      [
        "My main concern today", "Knee pain", "What I'd like to leave with", "A plan",
        "My health conditions", "Asthma", "My current medicines", "Sertraline 50 mg",
        "My allergies", "Penicillin (rash)", "Patient's own notes. Not medical advice.",
      ])
    app.navigationBars.buttons.firstMatch.tap()
    app.navigationBars.buttons["Appointments"].tap()

    app.buttons["My details"].tap()
    app.staticTexts["My current medicines"].tap()
    app.typeText(", once a day")
    app.navigationBars.buttons["Appointments"].tap()
    app.buttons["New appointment"].tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText("Headaches")
    XCTAssertEqual(
      textsWhenReading(in: app),
      [
        "My main concern today", "Headaches", "My health conditions", "Asthma",
        "My current medicines", "Sertraline 50 mg, once a day",
        "My allergies", "Penicillin (rash)", "Patient's own notes. Not medical advice.",
      ])
  }

  @MainActor
  func testDetailsThatCannotBeStoredAreKeptAndCanBeTriedAgain() throws {
    let app = launch()
    try Data().write(to: folder)  // A file in place of the folder blocks every save.
    app.buttons["My details"].tap()
    app.staticTexts["My allergies"].tap()
    app.typeText("Penicillin (rash)")
    XCTAssert(app.staticTexts["Not saved"].appears())

    app.navigationBars.buttons["Appointments"].tap()
    app.buttons["My details"].tap()
    let allergies = app.textViews["My allergies"]
    XCTAssertEqual(allergies.value as? String, "Penicillin (rash)")
    XCTAssert(app.staticTexts["Not saved"].exists)

    try FileManager.default.removeItem(at: folder)
    app.buttons["Try again"].tap()
    XCTAssert(app.staticTexts["Saved"].appears())
    app.terminate()
    app.launch()
    app.buttons["My details"].tap()
    XCTAssertEqual(allergies.value as? String, "Penicillin (rash)")
  }

  @MainActor
  func testIOSCorrectsAWordInANoteButNotInMyDetails() {
    let app = launch()
    app.buttons["New appointment"].tap()
    let concern = app.textViews["My main concern today"]
    concern.tap()
    tapKeys("Headace", in: app)
    let corrected = (concern.value as? String)?.lowercased()
    XCTAssertEqual(corrected?.hasPrefix("headache "), true)  // A grey suggestion may follow.

    app.navigationBars.buttons["Appointments"].tap()
    app.buttons["My details"].tap()
    for title in ["My health conditions", "My current medicines"] {
      let field = app.textViews[title]
      field.tap()
      tapKeys("Headace", in: app)
      XCTAssertEqual(field.value as? String, "Headace ")
    }
  }

  /// Types a word and a space like a person, because iOS does not correct text from `typeText`.
  /// This needs the simulator's original settings: an English keyboard that corrects words.
  @MainActor
  private func tapKeys(_ word: String, in app: XCUIApplication) {
    XCTAssert(app.keyboards.keys["space"].appears())
    for letter in word { app.keyboards.keys[String(letter)].tap() }
    app.keyboards.keys["space"].tap()
  }

  @MainActor
  private func textsWhenReading(in app: XCUIApplication) -> [String] {
    app.buttons["Read"].tap()
    let end = app.staticTexts["Patient's own notes. Not medical advice."]
    XCTAssert(end.appears())
    return app.scrollViews.firstMatch.staticTexts.allElementsBoundByIndex.map(\.label)
  }
}
