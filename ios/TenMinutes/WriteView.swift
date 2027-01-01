import SwiftUI

/// The screen to write a note, or My details.
struct WriteView: View {
  let store: NoteStore
  let id: Note.ID
  /// Where the cursor is when the screen opens.
  @State var start: NoteSection?
  @FocusState private var editedSection: NoteSection?
  @AccessibilityFocusState private var spokenSection: NoteSection?
  @State private var isCalendarOpen = false
  @Environment(\.dynamicTypeSize) private var textSize
  @Environment(\.verticalSizeClass) private var verticalSizeClass

  var body: some View {
    let note = store.note(id)
    ScrollView {
      VStack(spacing: 12) {
        if !isDetails {
          AppointmentCard(appointment: note.appointment, isOpen: $isCalendarOpen) {
            store.setAppointment($0, of: id)
          }
        }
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
        status.toolbarItems
        if !isDetails {
          ToolbarItem {
            NavigationLink("Read", value: Screen.read(id))
          }
        }
      }
    }
    .onChange(of: status.state, initial: true) {
      status.announceIfNotSaved()
    }
    .onAppear {
      guard let start else { return }
      editedSection = start
      spokenSection = start
      self.start = nil  // Not again when the person comes back from reading.
    }
    .onChange(of: isCalendarOpen) {
      if isCalendarOpen { editedSection = nil }  // The keyboard would hide the calendar.
    }
  }

  private var isDetails: Bool {
    id == store.details.id
  }

  private var status: SaveStatus {
    SaveStatus(store: store, id: id)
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
      if status.state != .waiting {
        Label(
          status.text,
          systemImage: status.state == .saved ? "checkmark" : "exclamationmark.triangle"
        )
        .foregroundStyle(status.color)
      }
      if status.state == .failed {
        Button(action: status.tryAgain) {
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
    Card(title: section.title, isEdited: editedSection == section) {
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
        .accessibilityFocused($spokenSection, equals: section)
      }
    }
    .onTapGesture { editedSection = section }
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
