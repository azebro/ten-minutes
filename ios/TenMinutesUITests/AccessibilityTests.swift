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
    for textSize in ["L", "AccessibilityXXXL"] {
      try store([
        "concern": "Headaches that wake me at night, four nights out of seven, since May"
      ])
      try store([
        "concern": "Knee pain on the stairs", "tried": "Rest and ice", "outcome": "A plan",
      ])
      let app = launch(
        "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategory\(textSize)")
      let variant = "\(appearance == .dark ? "dark" : "light")-\(textSize)"
      let row = app.buttons.element(containing: "Knee pain on the stairs")
      XCTAssert(row.waitForExistence(timeout: 5))
      XCTAssertEqual(XCUIScreen.main.isDark, appearance == .dark)
      try audit(app, "list-\(variant)", bar: ["New appointment"])

      let openDetails = app.buttons["My details"]
      openDetails.tap()
      XCTAssert(app.textViews["My allergies"].waitForExistence(timeout: 5))
      try audit(app, "details-empty-\(variant)")
      app.staticTexts["My current medicines"].tap()
      app.typeText("Sertraline 50 mg")
      XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 2))
      reopenWithoutKeyboard(app, with: openDetails)
      try audit(app, "details-\(variant)", bar: ["Saved"])
      try auditNotSaved(
        app, "details-not-saved", variant, typingIn: "My allergies", with: openDetails,
        bar: ["Not saved", "Try again"])
      app.navigationBars.buttons["Appointments"].tap()

      row.tap()
      XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 5))
      try audit(app, "writing-\(variant)", bar: ["Saved", "Read"])

      app.buttons["Read"].tap()
      XCTAssert(app.staticTexts["Rest and ice"].waitForExistence(timeout: 5))
      try audit(app, "reading-\(variant)")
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
    XCTAssert(app.staticTexts["Not saved"].waitForExistence(timeout: 2))
    reopenWithoutKeyboard(app, with: opener)
    try audit(app, "\(name)-\(variant)", bar: bar)
    XCUIDevice.shared.orientation = .landscapeLeft
    XCTAssert(app.navigationBars.staticTexts["Not saved"].waitForExistence(timeout: 5))
    try audit(app, "\(name)-landscape-\(variant)")
    XCUIDevice.shared.orientation = .portrait
    try setFolderPermissions(0o700)
  }

  /// The keyboard would leave half-hidden text behind it.
  @MainActor
  private func reopenWithoutKeyboard(_ app: XCUIApplication, with opener: XCUIElement) {
    app.navigationBars.buttons["Appointments"].tap()
    opener.tap()
    XCTAssert(app.navigationBars.buttons["Appointments"].waitForExistence(timeout: 5))
  }

  /// `bar` names what the bar at the bottom shows, starting at its top.
  @MainActor
  private func audit(_ app: XCUIApplication, _ name: String, bar: [String] = []) throws {
    let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    screenshot.name = name
    screenshot.lifetime = .keepAlways
    add(screenshot)
    let bottom =
      bar.first.map { app.descendants(matching: .any)[$0].firstMatch.frame.minY }
      ?? app.frame.maxY
    try app.performAccessibilityAudit { issue in
      guard let element = issue.element else { return false }
      let isInNavigationBar = app.navigationBars.firstMatch.frame.contains(element.frame)
      return switch issue.auditType {
      // Only the first words in the list may be cut off.
      case .textClipped: element.label.hasPrefix("Headaches")
      // iOS limits how large text gets in the navigation bar.
      case .dynamicType: isInNavigationBar
      // The colours of half-covered text cannot be measured. On iOS 27, the audit also
      // misjudges the black text on iOS's own glass buttons.
      case .contrast:
        element.frame.maxY > bottom && !bar.contains(element.label)
          || isInNavigationBar && element.label == "Read"
      default: false
      }
    }
  }

  private func setFolderPermissions(_ permissions: Int) throws {
    try FileManager.default.setAttributes(
      [.posixPermissions: permissions], ofItemAtPath: folder.path)
  }
}
