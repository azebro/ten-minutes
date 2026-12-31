import SwiftUI

/// The screen to write a note, or My details.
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
        ForEach(isDetails ? NoteSection.details : NoteSection.appointment, id: \.self) { section in
          card(for: section, text: note[section])
        }
        if isDetails {
          Text("These appear at the end of every appointment when you read it.")
            .font(.footnote)
            .foregroundStyle(.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal)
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
    .navigationTitle(isDetails ? "My details" : note.date)
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      if isCramped {
        ToolbarItem(placement: .subtitle) {
          Text(saveStatus)
            .foregroundStyle(saveStatusColor)
        }
        ToolbarItemGroup {
          if saveState == .failed {
            Button("Try again", systemImage: "arrow.clockwise", action: tryAgain)
          }
          if !isDetails {
            NavigationLink("Read", value: Screen.read(id))
          }
        }
      }
    }
    .onChange(of: saveState, initial: true) {
      announceIfNotSaved()
    }
  }

  private var isDetails: Bool {
    id == store.details.id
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
      ? AnyLayout(VStackLayout(alignment: isDetails ? .center : .leading))
      : AnyLayout(HStackLayout())
    return layout {
      if saveState != .waiting {
        Label(
          saveStatus, systemImage: saveState == .saved ? "checkmark" : "exclamationmark.triangle"
        )
        .foregroundStyle(saveStatusColor)
      }
      if saveState == .failed {
        Button(action: tryAgain) {
          Text("Try again")
            .fontWeight(.semibold)
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
      }
      if !isDetails {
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
    }
    // In My details, the bar holds only the status. It keeps its height without one, so that
    // nothing moves while the person types.
    .frame(maxWidth: .infinity, minHeight: 44)
    .padding(isDetails ? EdgeInsets() : EdgeInsets(top: 6, leading: 16, bottom: 6, trailing: 6))
    .background(isDetails ? Color.page : .surface, in: .rect(cornerRadius: 31))
    .padding([.horizontal, .bottom])
    .padding(.top, 8)
    .background(.page)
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
          },
          autocorrects: !isDetails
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

  private func tryAgain() {
    store.save()
    announceIfNotSaved()
  }

  private func announceIfNotSaved() {
    if saveState == .failed { AccessibilityNotification.postFailure("Not saved") }
  }
}

extension AccessibilityNotification {
  /// Makes VoiceOver say what failed before it says anything else.
  static func postFailure(_ text: String) {
    var message = AttributedString(text)
    message.accessibilitySpeechAnnouncementPriority = .high
    Announcement(message).post()
  }
}
