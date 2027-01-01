import XCTest

final class ShareCopyDeleteTests: AppTestCase {
  @MainActor
  func testShareOffersTheTextOfTheNoteAndMyDetails() throws {
    try store(["concern": "Headaches", "outcome": "A plan"])
    try store(["allergies": "Penicillin (rash)"], as: "details")
    let app = launch()
    app.buttons.element(containing: "Headaches").tap()
    app.buttons["Read"].tap()
    app.buttons["Share"].tap()
    let menu = app.otherElements["ActivityListView"]
    XCTAssert(menu.appears())
    let preview = menu.descendants(matching: .any)
      .matching(NSPredicate(format: "label BEGINSWITH 'Started 26 Dec 2026'")).firstMatch
    XCTAssert(preview.appears())
    // The preview shows line breaks as spaces.
    XCTAssertEqual(
      preview.label.split(whereSeparator: \.isWhitespace).joined(separator: " "),
      """
      Started 26 Dec 2026 My main concern today Headaches What I'd like to leave with A plan \
      My allergies Penicillin (rash) Patient's own notes. Not medical advice.
      """)
  }

  @MainActor
  func testACopyOpensForWritingAndTheOriginalStaysAsItWas() throws {
    try store(["concern": "Knee pain", "outcome": "A plan"])
    let app = launch()
    let original = app.buttons["Knee pain, Started 26 Dec 2026"]
    XCTAssert(original.appears())
    original.swipeLeft()
    app.buttons["Copy"].tap()
    let concern = app.textViews["My main concern today"]
    XCTAssert(concern.appears())
    XCTAssertEqual(concern.value as? String, "Knee pain")
    XCTAssertEqual(app.textViews["What I'd like to leave with"].value as? String, "A plan")
    XCTAssert(app.staticTexts["Saved"].appears())

    app.staticTexts["My main concern today"].tap()
    app.typeText(" on the stairs")
    app.navigationBars.buttons["Appointments"].tap()
    let today = Date.now.formatted(
      .dateTime.day().month().year().locale(Locale(identifier: "en_GB")))
    XCTAssert(app.buttons["Knee pain on the stairs, Started \(today)"].appears())
    original.tap()
    XCTAssertEqual(concern.value as? String, "Knee pain")
  }

  @MainActor
  func testANoteIsOnlyDeletedOnceThePersonConfirms() throws {
    try store(["concern": "Knee pain"])
    try store(["concern": "Headaches"])
    let app = launch()
    let note = app.buttons["Knee pain, Started 26 Dec 2026"]
    XCTAssert(note.appears())
    note.swipeLeft()
    app.buttons["Delete"].tap()
    XCTAssert(app.buttons["Delete permanently"].appears())
    XCTAssertEqual(
      app.scrollViews.firstMatch.staticTexts.allElementsBoundByIndex.map(\.label),
      [
        "Started 26 Dec 2026", "Knee pain",
        """
        This appointment will be deleted permanently. Copies made from it are not affected. \
        Notes you have shared and older backups may still hold a copy.
        """,
      ])
    app.buttons["Cancel"].tap()
    waitUntilStill()
    XCTAssert(note.isHittable)

    note.swipeLeft()
    app.buttons["Delete"].tap()
    app.buttons["Delete permanently"].tap()
    XCTAssert(app.buttons["Delete permanently"].waitForNonExistence(timeout: 20))
    waitUntilStill()
    let otherNote = app.buttons["Headaches, Started 26 Dec 2026"]
    XCTAssert(otherNote.isHittable)
    XCTAssertFalse(note.exists)
    app.terminate()
    app.launch()
    XCTAssert(otherNote.appears())
    XCTAssertFalse(note.exists)
  }

  @MainActor
  func testWhatCannotBeCopiedOrDeletedIsReportedAndStays() throws {
    try store(["concern": "Knee pain"])
    let app = launch()
    let note = app.buttons["Knee pain, Started 26 Dec 2026"]
    XCTAssert(note.appears())
    try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
    note.swipeLeft()
    app.buttons["Copy"].tap()
    let alert = app.alerts["This appointment couldn't be copied. Nothing has changed."]
    XCTAssert(alert.appears())
    alert.buttons["OK"].tap()

    waitUntilStill()
    note.swipeLeft()
    app.buttons["Delete"].tap()
    app.buttons["Delete permanently"].tap()
    XCTAssert(
      app.staticTexts["This appointment couldn't be deleted. Nothing has changed."].appears())
    app.buttons["Cancel"].tap()
    waitUntilStill()
    XCTAssert(note.isHittable)
    let allNotes = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Knee pain'"))
    XCTAssertEqual(allNotes.count, 1)
  }
}
