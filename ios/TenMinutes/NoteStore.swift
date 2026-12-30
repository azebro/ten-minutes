import Foundation

/// Keeps all notes in memory, and each one in a file of its own so that a damaged
/// file affects only one note.
@Observable
final class NoteStore {
  enum SaveState { case waiting, saved, failed }

  private struct File: Codable {
    static let currentVersion = 1
    var version = currentVersion
    let note: Note
  }

  /// Newest first.
  private(set) var notes: [Note] = []
  private(set) var hasUnreadableNotes = false

  private let folder: URL
  private var saveStates: [Note.ID: SaveState] = [:]
  private var newNoteID: Note.ID?
  private var delayedSave: Task<Void, Never>?

  init(folder: URL) {
    self.folder = folder
    guard FileManager.default.fileExists(atPath: folder.path) else { return }
    do {
      let files = try FileManager.default.contentsOfDirectory(
        at: folder, includingPropertiesForKeys: nil)
      for file in files where file.pathExtension == "json" {
        do {
          let note = try Self.read(file)
          notes.append(note)
          saveStates[note.id] = .saved
        } catch {
          hasUnreadableNotes = true
        }
      }
    } catch {
      hasUnreadableNotes = true
    }
    notes.sort { $0.created > $1.created }
  }

  /// Returns a blank note for one that was just discarded, while its screen closes.
  func note(_ id: Note.ID) -> Note {
    notes.first { $0.id == id } ?? Note()
  }

  func saveState(of id: Note.ID) -> SaveState {
    saveStates[id] ?? .waiting
  }

  func startNote() -> Note.ID {
    discardNewNoteIfBlank()
    let note = Note()
    notes.insert(note, at: 0)
    newNoteID = note.id
    return note.id
  }

  func setText(_ text: String, for section: NoteSection, of id: Note.ID) {
    guard let index = notes.firstIndex(where: { $0.id == id }) else { return }
    // Strings can be equal and still differ in their characters, such as é and e + ´.
    if notes[index][section].unicodeScalars.elementsEqual(text.unicodeScalars) { return }
    notes[index][section] = text
    if saveStates[id] != .failed { saveStates[id] = .waiting }

    delayedSave?.cancel()
    delayedSave = Task {
      try? await Task.sleep(for: .milliseconds(500))
      if !Task.isCancelled { save() }
    }
  }

  /// Stores every note that has changed since it was last stored.
  func save() {
    delayedSave?.cancel()
    for note in notes where saveState(of: note.id) != .saved {
      if note.isBlank, !isStored(note.id) {
        saveStates[note.id] = .waiting
        continue
      }
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try JSONEncoder().encode(File(note: note)).write(to: file(of: note.id), options: .atomic)
        saveStates[note.id] = .saved
      } catch {
        saveStates[note.id] = .failed
      }
    }
  }

  /// A new note that is left blank is not kept, even if it had text for a moment.
  func discardNewNoteIfBlank() {
    guard let id = newNoteID else { return }
    newNoteID = nil
    guard note(id).isBlank else { return }
    try? FileManager.default.removeItem(at: file(of: id))
    if !isStored(id) {
      notes.removeAll { $0.id == id }
    }
  }

  private func isStored(_ id: Note.ID) -> Bool {
    FileManager.default.fileExists(atPath: file(of: id).path)
  }

  private func file(of id: Note.ID) -> URL {
    folder.appending(path: "\(id.uuidString).json")
  }

  private static func read(_ file: URL) throws -> Note {
    let content = try JSONDecoder().decode(File.self, from: Data(contentsOf: file))
    // An older build must not read a newer file and then drop what it does not know.
    guard content.version == File.currentVersion else {
      throw CocoaError(.fileReadCorruptFile)
    }
    return content.note
  }
}
