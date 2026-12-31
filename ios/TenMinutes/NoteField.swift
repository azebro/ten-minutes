import SwiftUI

/// A text field that grows with its text and reports only what the person wrote.
///
/// iOS adds its grey suggestions to the text of a field before they are accepted.
/// SwiftUI's own field reports them, so the app would store words nobody wrote.
struct NoteField: UIViewRepresentable {
  static let insets = EdgeInsets(top: 6, leading: 16, bottom: 16, trailing: 16)

  let label: String
  let hint: String
  @Binding var text: String
  var autocorrects = true

  func makeCoordinator() -> Coordinator {
    Coordinator(field: self)
  }

  func makeUIView(context: Context) -> UITextView {
    let view = UITextView()
    view.delegate = context.coordinator
    view.isScrollEnabled = false
    view.backgroundColor = .clear
    view.textColor = .ink
    view.font = .preferredFont(forTextStyle: .body)
    view.adjustsFontForContentSizeCategory = true
    if !autocorrects {
      view.autocorrectionType = .no
      // A space accepts a grey suggestion, so it could change a word too.
      view.inlinePredictionType = .no
    }
    view.textContainer.lineFragmentPadding = 0
    view.textContainerInset = UIEdgeInsets(
      top: Self.insets.top, left: Self.insets.leading,
      bottom: Self.insets.bottom, right: Self.insets.trailing)
    view.accessibilityLabel = label
    return view
  }

  func updateUIView(_ view: UITextView, context: Context) {
    context.coordinator.field = self
    if view.writtenText != text { view.text = text }
    view.accessibilityValue = text.isEmpty ? hint : nil
  }

  func sizeThatFits(
    _ proposal: ProposedViewSize, uiView view: UITextView, context: Context
  ) -> CGSize? {
    guard let width = proposal.width, width.isFinite else { return nil }
    let size = CGSize(width: width, height: .greatestFiniteMagnitude)
    return CGSize(width: width, height: max(44, view.sizeThatFits(size).height))
  }

  final class Coordinator: NSObject, UITextViewDelegate {
    var field: NoteField

    init(field: NoteField) {
      self.field = field
    }

    func textViewDidChange(_ view: UITextView) {
      field.text = view.writtenText
    }
  }
}

extension UITextView {
  /// The text without a suggestion that is not accepted yet. A suggestion is marked
  /// text right after the cursor. In a word that is still being composed, the cursor
  /// follows the marked text. Where suggestions are off, everything is the person's own.
  fileprivate var writtenText: String {
    guard inlinePredictionType != .no, let marked = markedTextRange,
      let cursor = selectedTextRange, cursor.isEmpty,
      compare(cursor.start, to: marked.start) == .orderedSame
    else { return text }
    let start = offset(from: beginningOfDocument, to: marked.start)
    let length = offset(from: marked.start, to: marked.end)
    return (text as NSString)
      .replacingCharacters(in: NSRange(location: start, length: length), with: "")
  }
}
