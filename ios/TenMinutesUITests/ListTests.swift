import XCTest

final class ListTests: AppTestCase {
  @MainActor
  func testTheListShowsWhatComesNext() throws {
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
    let midnight = nextMidnight()
    try store(["concern": "Knee pain"], on: midnight.day)
    let app = launch(in: midnight.zone)
    XCTAssert(app.buttons.element(containing: "10:30, today").appears())
    XCTAssert(app.staticTexts["Upcoming"].exists)
    XCTAssert(
      app.staticTexts["Past"].waitForExistence(timeout: midnight.date.timeIntervalSinceNow + 5))
    XCTAssert(Date.now >= midnight.date)
    XCTAssertFalse(app.staticTexts["Upcoming"].exists)
    XCTAssertFalse(app.buttons.element(containing: "today").exists)
  }

  @MainActor
  func testTheListIsRightWhenThePersonReturnsTheNextDay() throws {
    let midnight = nextMidnight()
    try store(["concern": "Knee pain"], on: midnight.day)
    let app = launch(in: midnight.zone)
    XCTAssert(app.buttons.element(containing: "10:30, today").appears())
    XCUIDevice.shared.press(.home)
    Thread.sleep(until: midnight.date + 5)
    app.activate()
    XCTAssert(app.staticTexts["Past"].waitForExistence(timeout: 5))
    XCTAssertFalse(app.staticTexts["Upcoming"].exists)
  }

  /// A time zone where the day ends in less than two minutes.
  private func nextMidnight() -> (date: Date, zone: TimeZone, day: DateComponents) {
    let midnight = Int(((Date.now.timeIntervalSince1970 + 40) / 60).rounded(.up)) * 60
    let secondsInLondon = midnight % 86_400
    let zone = TimeZone(
      secondsFromGMT: secondsInLondon < 43_200 ? -secondsInLondon : 86_400 - secondsInLondon)!
    var calendar = gregorian
    calendar.timeZone = zone
    let date = Date(timeIntervalSince1970: Double(midnight))
    return (date, zone, calendar.dateComponents([.year, .month, .day], from: date - 1))
  }

  private func text(_ day: DateComponents) -> String {
    gregorian.date(from: day)!
      .formatted(Date.FormatStyle(locale: Locale(identifier: "en_GB")).day().month().year())
  }
}
