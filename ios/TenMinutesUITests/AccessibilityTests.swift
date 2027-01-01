import XCTest

final class AccessibilityTests: AppTestCase {
  @MainActor
  func testTheScreensPassTheAuditInLightMode() throws {
    try auditTheScreens(in: .light)
  }

  @MainActor
  func testTheScreensPassTheAuditInDarkMode() throws {
    try auditTheScreens(in: .dark)
  }

  @MainActor
  private func auditTheScreens(in appearance: XCUIDevice.Appearance) throws {
    XCUIDevice.shared.appearance = appearance
    defer {
      XCUIDevice.shared.appearance = .light
      XCUIDevice.shared.orientation = .portrait
    }
    let emptyApp = launch()
    XCTAssert(emptyApp.staticTexts["No appointments yet"].appears())
    if XCUIScreen.main.isDark != (appearance == .dark) {
      // The Simulator can miss a change, and then it ignores the same one.
      XCUIDevice.shared.appearance = appearance == .dark ? .light : .dark
      XCUIDevice.shared.appearance = appearance
    }
    try audit(
      emptyApp, "list-empty-\(appearance == .dark ? "dark" : "light")", bar: ["New appointment"])
    emptyApp.terminate()
    for textSize in ["L", "AccessibilityXXXL"] {
      try store([
        "concern": "Headaches that wake me at night, four nights out of seven, since May"
      ])
      try store(
        [
          "concern": "Knee pain on the stairs", "tried": "Rest and ice",
          "questions": "Do I need a scan?\nWhat can I do at home?",
          "agreed": "Back in two weeks",
        ], on: day(0))
      let app = launch(
        "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategory\(textSize)")
      let variant = "\(appearance == .dark ? "dark" : "light")-\(textSize)"
      let row = app.buttons.element(containing: "Knee pain on the stairs")
      XCTAssert(row.appears())
      XCTAssertEqual(XCUIScreen.main.isDark, appearance == .dark)
      try audit(app, "list-\(variant)", bar: ["New appointment"])

      try setFolderPermissions(0o500)
      row.swipeLeft()
      XCTAssert(app.buttons["Copy"].appears())
      // Checks that change the text size would close the buttons.
      try audit(
        app, "list-swiped-\(variant)", only: ["Copy", "Delete"],
        for: .all.subtracting([.dynamicType, .textClipped]))
      XCTAssert(app.buttons["Copy"].exists)
      app.buttons["Delete"].tap()
      app.buttons["Delete permanently"].tap()
      XCTAssert(
        app.staticTexts["This appointment couldn't be deleted. Nothing has changed."].appears())
      // The sheet grows with its text, but the audit does not wait for that when it changes the
      // text size. It would report text as cut off that is not.
      try audit(app, "delete-failed-\(variant)", for: .all.subtracting(.textClipped))
      app.buttons["Cancel"].tap()
      try setFolderPermissions(0o700)

      let openDetails = app.buttons["My details"]
      openDetails.tap()
      XCTAssert(app.textViews["My allergies"].appears())
      try audit(app, "details-empty-\(variant)")
      app.staticTexts["My health conditions"].tap()
      app.typeText("High blood pressure since 2019")
      XCTAssert(app.staticTexts["Saved"].appears())
      reopenWithoutKeyboard(app, with: openDetails)
      try audit(app, "details-\(variant)", bar: ["Saved"])
      try auditNotSaved(
        app, "details-not-saved", variant, typingIn: "My health conditions",
        with: openDetails, bar: ["Not saved", "Try again"])
      app.navigationBars.buttons["Appointments"].tap()

      app.buttons["New appointment"].tap()
      XCTAssert(app.buttons["Add date and time"].appears())
      try audit(app, "writing-new-\(variant)", bar: ["Read"])
      app.navigationBars.buttons["Appointments"].tap()

      row.tap()
      XCTAssert(app.staticTexts["Saved"].appears())
      try audit(app, "writing-\(variant)", bar: ["Saved", "Read"])
      app.buttons.element(containing: "10:30").tap()
      XCTAssert(app.datePickers.firstMatch.appears())
      try audit(app, "writing-calendar-\(variant)", bar: ["Saved", "Read"])

      app.buttons["Read"].tap()
      let question = app.switches["Do I need a scan?"]
      XCTAssert(question.appears())
      try audit(app, "reading-\(variant)")
      try setFolderPermissions(0o500)
      question.tap()
      XCTAssert(app.staticTexts["Not saved"].appears())
      try audit(app, "reading-not-saved-\(variant)")
      try setFolderPermissions(0o700)
      let agreed = app.buttons["Write what was agreed"]
      for _ in 1...10 where agreed.frame.maxY > app.frame.maxY { app.swipeUp() }
      XCTAssert(agreed.isHittable)
      try audit(app, "reading-end-\(variant)", only: [agreed.label])
      app.navigationBars.buttons.firstMatch.tap()

      try auditNotSaved(
        app, "not-saved", variant, typingIn: "My main concern today", with: row,
        bar: ["Not saved", "Try again", "Read"])
      XCTAssertEqual(XCUIScreen.main.isDark, appearance == .dark)
      app.terminate()
      try FileManager.default.removeItem(at: folder)
    }
  }

  /// Types where nothing can be stored, then audits the screen in both orientations.
  @MainActor
  private func auditNotSaved(
    _ app: XCUIApplication, _ name: String, _ variant: String, typingIn title: String,
    with opener: XCUIElement, bar: [String]
  ) throws {
    try setFolderPermissions(0o500)
    app.staticTexts[title].tap()
    app.typeText(".")
    XCTAssert(app.staticTexts["Not saved"].appears())
    reopenWithoutKeyboard(app, with: opener)
    try audit(app, "\(name)-\(variant)", bar: bar)
    XCUIDevice.shared.orientation = .landscapeLeft
    XCTAssert(app.navigationBars.staticTexts["Not saved"].appears())
    try audit(app, "\(name)-landscape-\(variant)")
    XCUIDevice.shared.orientation = .portrait
    try setFolderPermissions(0o700)
  }

  /// The keyboard would leave half-hidden text behind it.
  @MainActor
  private func reopenWithoutKeyboard(_ app: XCUIApplication, with opener: XCUIElement) {
    app.navigationBars.buttons["Appointments"].tap()
    opener.tap()
    XCTAssert(app.navigationBars.buttons["Appointments"].appears())
  }

  /// `bar` names what the bar at the bottom shows, starting at its top. `only` limits the audit
  /// to some elements, because swiping and scrolling move other text partly off the screen.
  @MainActor
  private func audit(
    _ app: XCUIApplication, _ name: String, bar: [String] = [], only: [String]? = nil,
    for types: XCUIAccessibilityAuditType = .all
  ) throws {
    waitUntilStill()
    let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    screenshot.name = name
    screenshot.lifetime = .keepAlways
    add(screenshot)
    let bottom =
      bar.first.map { app.descendants(matching: .any)[$0].firstMatch.frame.minY }
      ?? app.frame.maxY
    let calendar = app.datePickers.firstMatch
    let calendarFrame = calendar.exists ? calendar.frame : .null
    // Two checks change the text size, which moves what the others are looking at.
    let sizeChecks: XCUIAccessibilityAuditType = [.dynamicType, .textClipped]
    let parts = [types.subtracting(sizeChecks), types.intersection(sizeChecks)]
    for part in parts where !part.isEmpty {
      try app.performAccessibilityAudit(for: part) { issue in
        // The text of iOS's own calendar grows only partly. The letters above its days are not for
        // VoiceOver, which reads the weekday with every day. The audit reports both, partly without
        // saying where, and it misjudges the colours of the time.
        guard let element = issue.element else {
          return calendar.exists && [.dynamicType, .elementDetection].contains(issue.auditType)
        }
        if calendarFrame.contains(element.frame),
          issue.auditType == .dynamicType
            || issue.auditType == .contrast && element.label.contains(":")
        {
          return true
        }
        if let only, !only.contains(element.label) { return true }
        let isInNavigationBar = app.navigationBars.firstMatch.frame.contains(element.frame)
        return switch issue.auditType {
        // Only the first words in the list may be cut off.
        case .textClipped: element.label.hasPrefix("Headaches")
        // iOS limits how large text gets in the navigation bar. The line below the list leaves the
        // screen when the notes above it grow, so only the empty list can show that it grows too.
        case .dynamicType:
          isInNavigationBar || element.label.hasPrefix("Your notes stay") && !name.contains("empty")
        // The colours of half-covered text cannot be measured. On iOS 27, the audit also
        // misjudges the black text on iOS's own glass buttons.
        case .contrast:
          element.frame.maxY > bottom && !bar.contains(element.label)
            || isInNavigationBar && element.label == "Read"
        default: false
        }
      }
    }
  }

  private func setFolderPermissions(_ permissions: Int) throws {
    try FileManager.default.setAttributes(
      [.posixPermissions: permissions], ofItemAtPath: folder.path)
  }
}
