import SwiftUI

/// The note in large print, for reading in the room.
struct ReadView: View {
  let store: NoteStore
  let id: Note.ID

  var body: some View {
    let note = store.note(id)
    let sections = note.readingSections(details: store.details)
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        ForEach(sections, id: \.section) { section, text in
          VStack(alignment: .leading, spacing: 4) {
            Text(section.title)
              .font(.headline)
              .foregroundStyle(.tint)
              .accessibilityAddTraits(.isHeader)
            Text(text)
              .font(.title2)
              .foregroundStyle(.ink)
          }
        }
        Text(Note.disclaimer)
          .font(.footnote)
          .foregroundStyle(.muted)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding()
    }
    .background(.page)
    .plainNavigationBar()
    .navigationTitle(note.date)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ShareLink("Share", item: note.shareText(details: store.details))
    }
    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
  }
}
