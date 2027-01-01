import Foundation

/// Keeps all notes in memory, and each one in a file of its own so that a damaged
/// file affects only one note.
@Observable
final class NoteStore {
  enum SaveState { case waiting, saved, failed }

  /// Holds a note or My details. Version 1 comes from 1.0, which refuses later versions.
  private struct File: Codable {
    static let currentVersion = 2
    var version = currentVersion
    var note: Note?
    var details: Note?
  }

  /// Newest first.
  private(set) var notes: [Note] = []
  /// My details are kept like a note, but are read with every note.
  private(set) var details = Note()
  private(set) var hasUnreadableNotes = false

  private let folder: URL
  private var saveStates: [Note.ID: SaveState] = [:]
  private var newNoteIDs: Set<Note.ID> = []
  private var delayedSave: Task<Void, Never>?

  init(folder: URL) {
    self.folder = folder
    var storedDetails: [Note] = []
    do {
      let files = try FileManager.default.contentsOfDirectory(
        at: folder, includingPropertiesForKeys: nil)
      for file in files where file.pathExtension == "json" {
        do {
          let content = try Self.read(file)
          if let note = content.note { notes.append(note) }
          if let details = content.details { storedDetails.append(details) }
        } catch {
          hasUnreadableNotes = true
        }
      }
    } catch CocoaError.fileReadNoSuchFile {
      // Nothing has been stored yet.
    } catch {
      hasUnreadableNotes = true
    }
    notes.sort { $0.created > $1.created }
    // Details that could not be read once are kept, so there can be more than one file.
    if let latest = storedDetails.max(by: { $0.changed < $1.changed }) { details = latest }
    for note in notes + storedDetails { saveStates[note.id] = .saved }
  }

  /// Returns a blank note for one that was just discarded, while its screen closes.
  func note(_ id: Note.ID) -> Note {
    id == details.id ? details : notes.first { $0.id == id } ?? Note()
  }

  func saveState(of id: Note.ID) -> SaveState {
    saveStates[id] ?? .waiting
  }

  func startNote() -> Note.ID {
    discardBlankNewNotes()
    let note = Note()
    notes.insert(note, at: 0)
    newNoteIDs.insert(note.id)
    return note.id
  }

  /// Stores a new note with the same text and returns its ID. Like any new note, a blank one
  /// is not stored.
  func copy(_ id: Note.ID) throws -> Note.ID {
    let copy = Note(copying: note(id))
    if !copy.isBlank {
      try write(copy)
      saveStates[copy.id] = .saved
    }
    notes.insert(copy, at: 0)
    newNoteIDs.insert(copy.id)
    return copy.id
  }

  func delete(_ id: Note.ID) throws {
    try removeFile(of: id)
    notes.removeAll { $0.id == id }
    newNoteIDs.remove(id)
    saveStates[id] = nil
  }

  func setText(_ text: String, for section: NoteSection, of id: Note.ID) {
    // Strings can be equal and still differ in their characters, such as é and e + ´.
    if note(id)[section].unicodeScalars.elementsEqual(text.unicodeScalars) { return }
    let ticks = note(id).ticks
    if id == details.id {
      details[section] = text
    } else if let index = notes.firstIndex(where: { $0.id == id }) {
      notes[index][section] = text
    } else {
      return
    }
    if saveStates[id] != .failed { saveStates[id] = .waiting }

    delayedSave?.cancel()
    if note(id).ticks != ticks { return save() }
    delayedSave = Task {
      try? await Task.sleep(for: .milliseconds(500))
      if !Task.isCancelled { save() }
    }
  }

  func setAppointment(_ appointment: Appointment?, of id: Note.ID) {
    if note(id).appointment == appointment { return }
    changeAtOnce(id) { $0.appointment = appointment }
  }

  func setTicked(_ isTicked: Bool, _ question: String, of id: Note.ID) {
    if note(id).isTicked(question) == isTicked { return }
    changeAtOnce(id) { $0.setTicked(isTicked, question) }
  }

  /// Stores a change right away, so that it does not wait while the person keeps typing.
  private func changeAtOnce(_ id: Note.ID, _ change: (inout Note) -> Void) {
    guard let index = notes.firstIndex(where: { $0.id == id }) else { return }
    change(&notes[index])
    saveStates[id] = .waiting
    save()
  }

  /// Stores everything that has changed since it was last stored.
  func save() {
    delayedSave?.cancel()
    for note in notes + [details] where [.waiting, .failed].contains(saveStates[note.id]) {
      do {
        // A new note that is left blank is not kept, even if it had text for a moment.
        if note.isBlank, newNoteIDs.contains(note.id) {
          try removeFile(of: note.id)
          saveStates[note.id] = .waiting
        } else {
          try write(note)
          saveStates[note.id] = .saved
        }
      } catch {
        saveStates[note.id] = .failed
      }
    }
  }

  /// Called when the person returns to the list. From then on, a kept note is not new.
  func discardBlankNewNotes() {
    for id in newNoteIDs {
      if note(id).isBlank {
        // If this fails, the note stays new, so that the next save tries again.
        guard (try? removeFile(of: id)) != nil else { continue }
        notes.removeAll { $0.id == id }
      }
      newNoteIDs.remove(id)
    }
  }

  private func write(_ note: Note) throws {
    let content = note.id == details.id ? File(details: note) : File(note: note)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try JSONEncoder().encode(content)
      .write(to: folder.appending(path: Self.fileName(of: note.id)), options: .atomic)
  }

  private func removeFile(of id: Note.ID) throws {
    do {
      try FileManager.default.removeItem(at: folder.appending(path: Self.fileName(of: id)))
    } catch CocoaError.fileNoSuchFile {
      // It was never stored.
    }
  }

  private static func read(_ file: URL) throws -> File {
    let content = try JSONDecoder().decode(File.self, from: Data(contentsOf: file))
    // An older build must not read a newer file and then drop what it does not know. With
    // the wrong name, saving the note could replace another one.
    guard (1...File.currentVersion).contains(content.version),
      (content.note == nil) != (content.details == nil),
      let note = content.note ?? content.details, note.appointment?.exists != false,
      file.lastPathComponent == fileName(of: note.id)
    else { throw CocoaError(.fileReadCorruptFile) }
    return content
  }

  private static func fileName(of id: Note.ID) -> String {
    "\(id.uuidString).json"
  }
}
