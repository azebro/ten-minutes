import XCTest

final class AccessibilityTests: AppTestCase {
  @MainActor
  func testTheScreensPassTheAudit() throws {
    try store([
      "concern": "Headaches that wake me at night, four nights out of seven, since May"
    ])
    try store(["concern": "Knee pain on the stairs"])
    defer { XCUIDevice.shared.appearance = .light }
    for appearance in [XCUIDevice.Appearance.light, .dark] {
      XCUIDevice.shared.appearance = appearance
      for textSize in ["L", "AccessibilityXXXL"] {
        let app = launch(
          "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategory\(textSize)")
        // At the largest size, some text is behind the bar at the bottom, where iOS fades it.
        let checks = textSize == "L" ? XCUIAccessibilityAuditType.all : .all.subtracting(.contrast)
        let variant = "\(appearance == .dark ? "dark" : "light")-\(textSize)"
        let row = app.buttons.element(containing: "Knee pain on the stairs")
        XCTAssert(row.waitForExistence(timeout: 5))
        try audit(app, for: checks, "list-\(variant)")

        row.tap()
        XCTAssert(app.staticTexts["Saved"].waitForExistence(timeout: 5))
        try audit(app, for: checks, "writing-\(variant)")

        try setFolderPermissions(0o500)
        app.staticTexts["My main concern today"].tap()
        app.typeText(".")
        XCTAssert(app.staticTexts["Not saved"].waitForExistence(timeout: 2))
        // Without the keyboard, which leaves half-hidden text behind it.
        app.navigationBars.buttons["Appointments"].tap()
        row.tap()
        try audit(app, for: checks, "not-saved-\(variant)")
        try setFolderPermissions(0o700)
        app.terminate()
      }
    }
  }

  @MainActor
  private func audit(
    _ app: XCUIApplication, for checks: XCUIAccessibilityAuditType, _ name: String
  ) throws {
    let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    screenshot.name = name
    screenshot.lifetime = .keepAlways
    add(screenshot)
    try app.performAccessibilityAudit(for: checks) { issue in
      // Only the first words in the list may be cut off.
      issue.auditType == .textClipped && issue.element?.label.hasPrefix("Headaches") == true
    }
  }

  private func setFolderPermissions(_ permissions: Int) throws {
    try FileManager.default.setAttributes(
      [.posixPermissions: permissions], ofItemAtPath: folder.path)
  }
}
