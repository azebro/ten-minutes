import SwiftUI

/// Whether a note is stored, in words for the person.
struct SaveStatus {
  let store: NoteStore
  let id: Note.ID

  var state: NoteStore.SaveState {
    store.saveState(of: id)
  }

  var text: String {
    switch state {
    case .waiting: ""
    case .saved: "Saved"
    case .failed: "Not saved"
    }
  }

  var color: Color {
    state == .failed ? .danger : .success
  }

  func tryAgain() {
    store.save()
    announceIfNotSaved()
  }

  func announceIfNotSaved() {
    if state == .failed { AccessibilityNotification.postFailure("Not saved") }
  }

  /// The status below the title, for screens without a bar at the bottom.
  @ToolbarContentBuilder var toolbarItems: some ToolbarContent {
    ToolbarItem(placement: .subtitle) {
      Text(text)
        .foregroundStyle(color)
    }
    if state == .failed {
      ToolbarItem {
        Button("Try again", systemImage: "arrow.clockwise", action: tryAgain)
      }
    }
  }
}
