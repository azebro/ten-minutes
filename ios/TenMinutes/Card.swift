import SwiftUI

/// A card with a title on the writing screen.
struct Card<Content: View>: View {
  let title: String
  var isEdited = false
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(title)
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(.tint)
        .accessibilityAddTraits(.isHeader)
        .padding([.horizontal, .top])
      content
    }
    .background {
      RoundedRectangle(cornerRadius: 20)
        .fill(.surface)
        .strokeBorder(isEdited ? Color.accentColor : .line, lineWidth: isEdited ? 2 : 1)
    }
  }
}
