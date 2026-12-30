import SwiftUI

struct WriteView: View {
  let store: NoteStore
  let id: Note.ID
  @FocusState private var editedSection: NoteSection?
  @Environment(\.dynamicTypeSize) private var textSize

  var body: some View {
    let note = store.note(id)
    ScrollView {
      VStack(spacing: 12) {
        ForEach(NoteSection.allCases, id: \.self) { section in
          card(for: section, text: note[section])
        }
      }
      .padding()
    }
    .scrollDismissesKeyboard(.interactively)
    .background(.page)
    .safeAreaBar(edge: .bottom) {
      bar
    }
    .scrollEdgeEffectStyle(.hard, for: .bottom)
    .navigationTitle(note.date)
    .navigationBarTitleDisplayMode(.inline)
    .onChange(of: store.saveState(of: id)) { _, state in
      if state == .failed { announceNotSaved() }
    }
  }

  private func card(for section: NoteSection, text: String) -> some View {
    let isEdited = editedSection == section
    return VStack(alignment: .leading, spacing: 0) {
      Text(section.title)
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(.tint)
        .accessibilityAddTraits(.isHeader)
        .padding([.horizontal, .top])
      ZStack(alignment: .topLeading) {
        if text.isEmpty {
          Text(section.hint)
            .foregroundStyle(.muted)
            .padding(NoteField.insets)
            .accessibilityHidden(true)
        }
        NoteField(
          label: section.title, hint: section.hint,
          text: Binding {
            store.note(id)[section]
          } set: {
            store.setText($0, for: section, of: id)
          }
        )
        .focused($editedSection, equals: section)
      }
    }
    .background {
      RoundedRectangle(cornerRadius: 20)
        .fill(.surface)
        .strokeBorder(isEdited ? Color.accentColor : .line, lineWidth: isEdited ? 2 : 1)
    }
    .onTapGesture { editedSection = section }
  }

  private var bar: some View {
    // Side by side, the parts would not fit at the largest text sizes.
    let layout =
      textSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
    return layout { saveStatus }
      .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
      .padding(.horizontal)
      .padding(.vertical, 6)
      .background(.surface, in: .rect(cornerRadius: 28))
      .padding([.horizontal, .bottom])
      .padding(.top, 8)
  }

  @ViewBuilder
  private var saveStatus: some View {
    switch store.saveState(of: id) {
    case .waiting:
      EmptyView()
    case .saved:
      Label("Saved", systemImage: "checkmark")
        .foregroundStyle(.success)
    case .failed:
      Label("Not saved", systemImage: "exclamationmark.triangle")
        .foregroundStyle(.danger)
      Button("Try again") { store.save() }
        .fontWeight(.semibold)
        .frame(minHeight: 44)
    }
  }

  private func announceNotSaved() {
    var message = AttributedString("Not saved")
    message.accessibilitySpeechAnnouncementPriority = .high
    AccessibilityNotification.Announcement(message).post()
  }
}
