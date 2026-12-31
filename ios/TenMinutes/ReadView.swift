import SwiftUI

/// The note in large print, for reading in the room.
struct ReadView: View {
  let store: NoteStore
  let id: Note.ID

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        ForEach(NoteSection.allCases.filter { !text(in: $0).isBlank }, id: \.self) { section in
          VStack(alignment: .leading, spacing: 4) {
            Text(section.title)
              .font(.headline)
              .foregroundStyle(.tint)
              .accessibilityAddTraits(.isHeader)
            Text(text(in: section))
              .font(.title2)
              .foregroundStyle(.ink)
          }
        }
        Text("Patient's own notes. Not medical advice.")
          .font(.footnote)
          .foregroundStyle(.muted)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding()
    }
    .background(.page)
    .plainNavigationBar()
    .navigationTitle(store.note(id).date)
    .navigationBarTitleDisplayMode(.inline)
    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
  }

  private func text(in section: NoteSection) -> String {
    let source = NoteSection.details.contains(section) ? store.details : store.note(id)
    return source[section]
  }
}
