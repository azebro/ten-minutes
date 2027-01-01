import SwiftUI

/// The note in large print, for reading in the room.
struct ReadView: View {
  let store: NoteStore
  let id: Note.ID
  let writeWhatWasAgreed: () -> Void

  var body: some View {
    let note = store.note(id)
    let sections = note.readingSections(details: store.details)
    let status = SaveStatus(store: store, id: id)
    ScrollView {
      VStack(alignment: .leading, spacing: 20) {
        ForEach(sections, id: \.section) { section, text in
          VStack(alignment: .leading, spacing: 4) {
            Text(section.title)
              .font(.headline)
              .foregroundStyle(.tint)
              .accessibilityAddTraits(.isHeader)
            if section == .questions {
              questions(of: note)
            } else {
              Text(text)
                .font(.title2)
                .foregroundStyle(.ink)
            }
          }
        }
        Text(Note.disclaimer)
          .font(.footnote)
          .foregroundStyle(.muted)
        Button(action: writeWhatWasAgreed) {
          Text("Write what was agreed")
            .fontWeight(.semibold)
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .controlSize(.large)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding()
    }
    .background(.page)
    .plainNavigationBar()
    .navigationTitle(note.date)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      // "Saved" would only distract here.
      if status.state == .failed { status.toolbarItems }
      ToolbarItem {
        ShareLink("Share", item: note.shareText(details: store.details))
      }
    }
    .onChange(of: status.state, initial: true) {
      status.announceIfNotSaved()
    }
    .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
    .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
  }

  private func questions(of note: Note) -> some View {
    ForEach(Array(note.questions.enumerated()), id: \.offset) { _, question in
      if question.isBlank {
        Text(" ")
          .font(.title2)
          .accessibilityHidden(true)
      } else {
        Toggle(
          question,
          isOn: Binding {
            store.note(id).isTicked(question)
          } set: {
            store.setTicked($0, question, of: id)
          }
        )
        .toggleStyle(TickStyle())
      }
    }
  }
}

/// A question with a circle to tick off. All of it can be tapped.
private struct TickStyle: ToggleStyle {
  func makeBody(configuration: Configuration) -> some View {
    Button {
      configuration.isOn.toggle()
    } label: {
      HStack(alignment: .firstTextBaseline, spacing: 12) {
        Image(systemName: configuration.isOn ? "checkmark.circle.fill" : "circle")
          .foregroundStyle(.tint)
          .accessibilityHidden(true)
        configuration.label
          .foregroundStyle(.ink)
          .multilineTextAlignment(.leading)
      }
      .font(.title2)
      .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
  }
}
