import XCTest

final class AppointmentTests: AppTestCase {
  @MainActor
  func testAnAppointmentIsChosenFoundAfterARestartAndRemoved() throws {
    try store(["concern": "Knee pain"])
    let app = launch()
    app.buttons["Knee pain, Started 26 Dec 2026"].tap()
    app.buttons["Add date and time"].tap()
    let appointment = choose15th(ofMonth: 6, in: app) + ", 10:30"
    chooseHalfPastTen(in: app)
    XCTAssert(app.buttons[appointment].appears())
    XCTAssert(app.navigationBars.staticTexts[appointment].exists)
    XCTAssert(app.staticTexts["Saved"].exists)

    app.terminate()
    app.launch()
    app.buttons.element(containing: "Knee pain, \(appointment), in ").tap()
    app.buttons["Read"].tap()
    let title = app.navigationBars.staticTexts[appointment]
    XCTAssert(title.appears())
    app.navigationBars.buttons.firstMatch.tap()

    let calendar = app.datePickers.firstMatch
    app.buttons[appointment].tap()
    XCTAssert(calendar.appears())
    app.buttons[appointment].tap()
    XCTAssert(calendar.waitForNonExistence(timeout: 20))
    XCTAssert(title.exists)

    app.buttons[appointment].tap()
    app.buttons["Remove date and time"].tap()
    XCTAssert(app.buttons["Add date and time"].appears())
    XCTAssertFalse(calendar.exists)
    XCTAssert(app.navigationBars.staticTexts["Started 26 Dec 2026"].exists)
    app.terminate()
    app.launch()
    XCTAssert(app.buttons["Knee pain, Started 26 Dec 2026"].appears())
  }

  @MainActor
  func testTheCalendarClosesTheKeyboardAndOffersDatesInThePast() {
    let app = launch()
    app.buttons["New appointment"].tap()
    app.staticTexts["My main concern today"].tap()
    app.typeText("Knee pain")
    app.buttons["Add date and time"].tap()
    XCTAssert(app.keyboards.firstMatch.waitForNonExistence(timeout: 20))
    let day = choose15th(ofMonth: -1, in: app)
    XCTAssert(app.buttons.element(containing: day).appears())
    app.navigationBars.buttons["Appointments"].tap()
    XCTAssert(app.buttons.element(containing: "Knee pain, \(day)").appears())
  }

  /// Chooses the 15th, some months from now, and returns it as the app shows it. In six months,
  /// the clocks have changed.
  @MainActor
  private func choose15th(ofMonth distance: Int, in app: XCUIApplication) -> String {
    let nextHour = Date.now.addingTimeInterval(3600)  // This is where the calendar starts.
    let gregorian = Calendar(identifier: .gregorian)
    var day = gregorian.dateComponents([.year, .month], from: nextHour)
    day.month! += distance
    day.day = 15
    let date = gregorian.date(from: day)!
    let british = Date.FormatStyle(locale: Locale(identifier: "en_GB"))
    let arrow = app.buttons[distance > 0 ? "Next Month" : "Previous Month"]
    XCTAssert(arrow.appears())
    for _ in 1...abs(distance) {
      waitUntilStill()
      arrow.tap()
    }
    let button = app.buttons[date.formatted(british.weekday(.wide).day().month(.wide))]
    XCTAssert(button.appears())
    waitUntilStill()
    button.tap()
    return date.formatted(british.day().month().year())
  }

  @MainActor
  private func chooseHalfPastTen(in app: XCUIApplication) {
    app.datePickers.buttons.element(containing: ":").tap()
    XCTAssert(app.pickerWheels.firstMatch.appears())
    app.pickerWheels.element(boundBy: 0).adjust(toPickerWheelValue: "10")
    app.pickerWheels.element(boundBy: 1).adjust(toPickerWheelValue: "30")
  }
}
