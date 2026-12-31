import SwiftUI
import Testing
import UIKit

@testable import TenMinutes

/// iOS puts a word that is still being composed into the field as marked text. It
/// does the same with a grey suggestion, but leaves the cursor in front of it.
@Suite(.serialized)
final class NoteFieldTests {
  @Observable final class Model {
    var text = ""
  }

  private struct Host: View {
    @Bindable var model: Model
    var autocorrects = true
    var body: some View {
      NoteField(
        label: "My main concern today", hint: "Hint", text: $model.text,
        autocorrects: autocorrects)
    }
  }

  private let model = Model()
  private let window: UIWindow

  init() throws {
    let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene)
    window = UIWindow(windowScene: scene)
    window.rootViewController = UIHostingController(rootView: Host(model: model))
    window.makeKeyAndVisible()
    window.layoutIfNeeded()
  }

  @Test func aWordThatIsStillBeingComposedIsReported() throws {
    let field = try #require(window.firstTextView)
    field.insertText("I have a ")
    field.setMarkedText("head", selectedRange: NSRange(location: 4, length: 0))
    #expect(field.markedTextRange != nil)
    #expect(model.text == "I have a head")
  }

  @Test func aSuggestionIsReportedOnlyOnceItIsAccepted() throws {
    let field = try #require(window.firstTextView)
    field.insertText("I have a headac")
    field.setAttributedMarkedText(
      NSAttributedString(string: "he"), selectedRange: NSRange(location: 0, length: 0))
    #expect(field.text == "I have a headache")
    #expect(model.text == "I have a headac")

    field.setMarkedText(nil, selectedRange: NSRange(location: 0, length: 0))
    #expect(model.text == "I have a headac")
    field.insertText("he ")
    #expect(model.text == "I have a headache ")
  }

  @Test func iOSCanBeKeptFromChangingWords() throws {
    let field = try #require(window.firstTextView)
    #expect(field.autocorrectionType == .default)
    #expect(field.inlinePredictionType == .default)

    window.rootViewController = UIHostingController(
      rootView: Host(model: model, autocorrects: false))
    window.layoutIfNeeded()
    let exactField = try #require(window.firstTextView)
    #expect(exactField.autocorrectionType == .no)
    #expect(exactField.inlinePredictionType == .no)

    // Without suggestions, a word that is still being composed is the person's own, wherever
    // the cursor is.
    exactField.setAttributedMarkedText(
      NSAttributedString(string: "Sertral"), selectedRange: NSRange(location: 0, length: 0))
    #expect(model.text == "Sertral")
  }
}

extension UIView {
  fileprivate var firstTextView: UITextView? {
    self as? UITextView ?? subviews.lazy.compactMap(\.firstTextView).first
  }
}
