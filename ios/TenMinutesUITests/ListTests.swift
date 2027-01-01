import XCTest

final class ListTests: AppTestCase {
  @MainActor
  func testTheListShowsWhatComesNext() throws {
    moveMidnight(to: .now + 12 * 3600)  // So that the day can't change during the test.
    try store(["concern": "Asthma"], on: day(-120))
    try store(["concern": "Knee pain"], on: day(-1))
    try store(["concern": "Mole"])
    try store(["concern": "Headaches"], on: day(6))
    try store(["concern": "Blood test"], on: day(1))
    let app = launch()
    XCTAssert(app.staticTexts["Upcoming"].appears())
    let headings = app.staticTexts.matching(
      NSPredicate(format: "label IN %@", ["Upcoming", "No date yet", "Past"]))
    let notes = app.collectionViews.firstMatch.buttons
    XCTAssertEqual(
      (headings.allElementsBoundByIndex + notes.allElementsBoundByIndex)
        .sorted { $0.frame.minY < $1.frame.minY }.map(\.label),
      [
        "Upcoming",
        "Blood test, \(text(day(1))), 10:30, tomorrow",
        "Headaches, \(text(day(6))), 10:30, in 6 days",
        "No date yet",
        "Mole, Started 26 Dec 2026",
        "Past",
        "Knee pain, \(text(day(-1))), 10:30",
        "Asthma, \(text(day(-120))), 10:30",
      ])
  }

  @MainActor
  func testAnOpenListFollowsTheDay() throws {
    let midnight = nextMinute()
    let app = try launchOnTheDayOfAnAppointment(until: midnight)
    XCTAssert(
      app.staticTexts["Past"].waitForExistence(timeout: midnight.timeIntervalSinceNow + 20))
    XCTAssert(Date.now >= midnight)
    XCTAssertFalse(app.staticTexts["Upcoming"].exists)
    XCTAssertFalse(app.buttons.element(containing: "today").exists)
  }

  @MainActor
  func testTheListIsRightWhenThePersonReturnsTheNextDay() throws {
    let midnight = nextMinute()
    let app = try launchOnTheDayOfAnAppointment(until: midnight)
    XCUIDevice.shared.press(.home)
    Thread.sleep(until: midnight + 5)
    app.activate()
    // The list looks at the clock again only 55 seconds later.
    XCTAssert(app.staticTexts["Past"].appears())
    XCTAssertFalse(app.staticTexts["Upcoming"].exists)
  }

  /// The next full minute that leaves time to open the list first.
  private func nextMinute() -> Date {
    Date(timeIntervalSince1970: ((Date.now.timeIntervalSince1970 + 40) / 60).rounded(.up) * 60)
  }

  @MainActor
  private func launchOnTheDayOfAnAppointment(until midnight: Date) throws -> XCUIApplication {
    moveMidnight(to: midnight)
    try store(["concern": "Knee pain"], on: day(0))
    let app = launch()
    XCTAssert(app.buttons.element(containing: "10:30, today").appears())
    XCTAssert(app.staticTexts["Upcoming"].exists)
    return app
  }

  /// Moves the app to a time zone where a day ends at this moment.
  private func moveMidnight(to date: Date) {
    let minutes = Int(date.timeIntervalSince1970) / 60 % 1440
    calendar.timeZone = TimeZone(
      secondsFromGMT: (minutes < 720 ? -minutes : 1440 - minutes) * 60)!
  }

  private func text(_ day: DateComponents) -> String {
    calendar.date(from: day)!.formatted(
      Date.FormatStyle(locale: Locale(identifier: "en_GB"), timeZone: calendar.timeZone)
        .day().month().year())
  }
}
