import SwiftUI

enum Screen: Hashable {
  case write(Note.ID)
  case read(Note.ID)
  case details
}

struct AppointmentsView: View {
  let store: NoteStore
  @State private var path: [Screen] = []
  @State private var noteToDelete: Note?
  @State private var couldNotCopy = false
  @Environment(\.dynamicTypeSize) private var textSize

  var body: some View {
    NavigationStack(path: $path) {
      List {
        Section {
          if store.hasUnreadableNotes {
            unreadableNotice
          } else if store.notes.isEmpty {
            Text("No appointments yet")
              .foregroundStyle(.muted)
          }
          ForEach(store.notes) { note in
            NavigationLink(value: Screen.write(note.id)) {
              row(for: note)
            }
            .swipeActions(allowsFullSwipe: false) {
              // With the destructive role, iOS would remove the row before the person confirms.
              Button("Delete") { noteToDelete = note }
                .tint(.deleteButton)
              Button("Copy") { copy(note) }
                .tint(.copyButton)
            }
          }
        } header: {
          title
        } footer: {
          Text("Your notes stay on this iPhone and in its backups.")
            .foregroundStyle(.muted)
        }
        .listRowBackground(Color.surface)
      }
      .scrollContentBackground(.hidden)
      .background(.page)
      .safeAreaInset(edge: .bottom, spacing: 0) {
        newAppointmentButton
      }
      .plainNavigationBar()
      .navigationTitle("Appointments")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar(removing: .title)
      .toolbar {
        Button("My details", systemImage: "person") { path = [.details] }
      }
      .sheet(item: $noteToDelete) { note in
        DeleteView(store: store, note: note)
      }
      .alert(
        "This appointment couldn't be copied. Nothing has changed.", isPresented: $couldNotCopy
      ) {}
      .navigationDestination(for: Screen.self) { screen in
        switch screen {
        case .write(let id): WriteView(store: store, id: id)
        case .read(let id): ReadView(store: store, id: id)
        case .details: WriteView(store: store, id: store.details.id)
        }
      }
    }
    .onChange(of: path) {
      if path.isEmpty { store.discardBlankNewNotes() }
    }
  }

  /// The navigation bar's own large title is cut off at the largest text sizes.
  private var title: some View {
    Text("Appointments")
      .font(.largeTitle.bold())
      .foregroundStyle(.ink)
      .lineLimit(1)
      .minimumScaleFactor(0.5)
      .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
      .accessibilityAddTraits(.isHeader)
  }

  private var unreadableNotice: some View {
    Label(
      "Some of your text can't be read. It is still on this iPhone and has not been changed.",
      systemImage: "exclamationmark.triangle"
    )
    .foregroundStyle(.danger)
  }

  private func row(for note: Note) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(note.firstWords)
        .font(.headline)
        .foregroundStyle(.ink)
        .lineLimit(textSize.isAccessibilitySize ? 3 : 1)
      Text(note.date)
        .font(.subheadline)
        .foregroundStyle(.muted)
    }
    .padding(.vertical, 4)
  }

  private func copy(_ note: Note) {
    do {
      path = [.write(try store.copy(note.id))]
    } catch {
      couldNotCopy = true
    }
  }

  private var newAppointmentButton: some View {
    Button {
      path = [.write(store.startNote())]
    } label: {
      Text("New appointment")
        .fontWeight(.semibold)
        .foregroundStyle(.onAccent)
        .frame(maxWidth: .infinity)
    }
    .buttonStyle(.borderedProminent)
    .buttonBorderShape(.capsule)
    .controlSize(.large)
    .padding([.horizontal, .bottom])
    .padding(.top, 8)
    .background(.page)
  }
}
