import SwiftUI

/// Asks before a note is deleted. iOS's own alert would show the warning in a pale grey, and
/// only its first lines when the text is large.
struct DeleteView: View {
  let store: NoteStore
  let note: Note
  @State private var hasFailed = false
  @State private var height: CGFloat = 0
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        VStack(alignment: .leading, spacing: 4) {
          Text(note.date)
            .font(.subheadline)
            .foregroundStyle(.muted)
          Text(note.firstWords)
            .font(.title3.bold())
            .foregroundStyle(.ink)
            .accessibilityAddTraits(.isHeader)
        }
        Text(
          """
          This appointment will be deleted permanently. Copies made from it are not affected. \
          Notes you have shared and older backups may still hold a copy.
          """
        )
        .foregroundStyle(.ink)
        if hasFailed {
          Label(Self.failure, systemImage: "exclamationmark.triangle")
            .foregroundStyle(.danger)
        }
        buttons
      }
      .padding()
      .padding(.top)
      .onGeometryChange(for: CGFloat.self) {
        $0.size.height
      } action: {
        height = $0
      }
    }
    .scrollBounceBehavior(.basedOnSize)
    .presentationBackground(.page)
    .presentationDetents([.height(height)])
  }

  private static let failure = "This appointment couldn't be deleted. Nothing has changed."

  private var buttons: some View {
    VStack {
      Button(action: delete) {
        Text("Delete permanently")
          .fontWeight(.semibold)
          .foregroundStyle(.white)
          .frame(maxWidth: .infinity)
      }
      .buttonStyle(.borderedProminent)
      .tint(.deleteButton)
      Button {
        dismiss()
      } label: {
        Text("Cancel")
          .fontWeight(.semibold)
          .frame(maxWidth: .infinity)
      }
      .buttonStyle(.bordered)
    }
    .buttonBorderShape(.capsule)
    .controlSize(.large)
  }

  private func delete() {
    do {
      try store.delete(note.id)
      dismiss()
    } catch {
      hasFailed = true
      AccessibilityNotification.Announcement(Self.failure).post()
    }
  }
}
