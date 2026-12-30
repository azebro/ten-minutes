import SwiftUI

/// The note in large print, for reading in the room.
struct ReadView: View {
  let store: NoteStore
  let id: Note.ID

  var body: some View {
    let note = store.note(id)
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        ForEach(NoteSection.allCases.filter { !note[$0].isBlank }, id: \.self) { section in
          VStack(alignment: .leading, spacing: 4) {
            Text(section.title)
              .font(.headline)
              .foregroundStyle(.tint)
              .accessibilityAddTraits(.isHeader)
            Text(note[section])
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
    .navigationTitle(note.date)
    .navigationBarTitleDisplayMode(.inline)
    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
  }
}
