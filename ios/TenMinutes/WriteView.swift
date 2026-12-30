import SwiftUI

struct WriteView: View {
  let store: NoteStore
  let id: Note.ID
  @FocusState private var editedSection: NoteSection?
  @Environment(\.dynamicTypeSize) private var textSize
  @Environment(\.verticalSizeClass) private var verticalSizeClass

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
    .safeAreaInset(edge: .bottom, spacing: 0) {
      if !isCramped { bar }
    }
    .plainNavigationBar()
    .navigationTitle(note.date)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      if isCramped {
        ToolbarItem(placement: .subtitle) {
          Text(saveStatus)
            .foregroundStyle(saveStatusColor)
        }
        ToolbarItemGroup {
          tryAgainButton
          NavigationLink("Read", value: Screen.read(id))
        }
      }
    }
    .onChange(of: saveState) {
      if saveState == .failed { announceNotSaved() }
    }
  }

  private var saveState: NoteStore.SaveState {
    store.saveState(of: id)
  }

  private var saveStatus: String {
    switch saveState {
    case .waiting: ""
    case .saved: "Saved"
    case .failed: "Not saved"
    }
  }

  private var saveStatusColor: Color {
    saveState == .failed ? .danger : .success
  }

  /// Whether the bar would hide the text that is being written. Its parts are in the
  /// navigation bar then.
  private var isCramped: Bool {
    verticalSizeClass == .compact || (textSize.isAccessibilitySize && editedSection != nil)
  }

  private var bar: some View {
    // Side by side, the parts would not fit at the largest text sizes.
    let layout =
      textSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
    return layout {
      if saveState != .waiting {
        Label(
          saveStatus, systemImage: saveState == .saved ? "checkmark" : "exclamationmark.triangle"
        )
        .foregroundStyle(saveStatusColor)
      }
      tryAgainButton
        .labelStyle(.titleOnly)
        .fontWeight(.semibold)
        .frame(minHeight: 44)
      NavigationLink(value: Screen.read(id)) {
        Text("Read")
          .fontWeight(.semibold)
          .foregroundStyle(.onAccent)
      }
      .buttonStyle(.borderedProminent)
      .buttonBorderShape(.capsule)
      .controlSize(.large)
      .frame(maxWidth: .infinity, alignment: .trailing)
    }
    .padding(.leading)
    .padding([.vertical, .trailing], 6)
    .background(.surface, in: .rect(cornerRadius: 31))
    .padding([.horizontal, .bottom])
    .padding(.top, 8)
    .background(.page)
  }

  @ViewBuilder
  private var tryAgainButton: some View {
    if saveState == .failed {
      Button("Try again", systemImage: "arrow.clockwise") { store.save() }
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

  private func announceNotSaved() {
    var message = AttributedString("Not saved")
    message.accessibilitySpeechAnnouncementPriority = .high
    AccessibilityNotification.Announcement(message).post()
  }
}
