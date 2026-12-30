import SwiftUI

@main
struct TenMinutesApp: App {
  @State private var store = NoteStore(folder: .notes)
  @Environment(\.scenePhase) private var scenePhase

  var body: some Scene {
    WindowGroup {
      AppointmentsView(store: store)
    }
    .onChange(of: scenePhase) {
      store.save()
    }
  }
}

extension URL {
  /// The app's own folder, which iOS includes in the phone's backups.
  fileprivate static var notes: URL {
    #if DEBUG
      if let testFolder = UserDefaults.standard.string(forKey: "notesFolder") {
        return URL(filePath: testFolder, directoryHint: .isDirectory)
      }
    #endif
    return .applicationSupportDirectory.appending(path: "Notes", directoryHint: .isDirectory)
  }
}
