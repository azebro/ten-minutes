import Foundation
import Testing

@testable import TenMinutes

final class NoteStoreTests {
  private let folder = URL.temporaryDirectory.appending(
    path: UUID().uuidString, directoryHint: .isDirectory)

  deinit {
    try? FileManager.default.removeItem(at: folder)
  }

  // MARK: Writing and reading back

  @Test(arguments: [
    String(repeating: "Paracetamol, 2 × 500 mg 👩🏽‍⚕️\n", count: 400).prefix(10_000).description,
    "  spaces and line breaks at both ends \n\n",
    "e\u{301} is not é, and\r\nWindows line breaks and \u{0} stay",
  ])
  func textIsReadBackExactly(text: String) throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText(text, for: .happening, of: id)
    store.save()

    let note = try #require(NoteStore(folder: folder).notes.first)
    #expect(Array(note[.happening].unicodeScalars) == Array(text.unicodeScalars))
  }

  @Test func aChangeToAnEquivalentCharacterIsStored() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("caf\u{E9}", for: .concern, of: id)
    store.save()
    store.setText("cafe\u{301}", for: .concern, of: id)
    store.save()

    let note = try #require(NoteStore(folder: folder).notes.first)
    #expect(Array(note[.concern].unicodeScalars) == Array("cafe\u{301}".unicodeScalars))
  }

  @Test func aNoteKeepsItsIDAndDates() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.save()
    let first = try #require(NoteStore(folder: folder).notes.first)
    #expect(first.id == id)
    #expect(first.created == store.note(id).created)
    #expect(first.changed == store.note(id).changed)

    store.setText("Knee pain on the stairs", for: .concern, of: id)
    store.save()
    let second = try #require(NoteStore(folder: folder).notes.first)
    #expect(second.id == id)
    #expect(second.created == first.created)
    #expect(second.changed > first.changed)
  }

  @Test func newestNoteComesFirst() {
    let store = NoteStore(folder: folder)
    for concern in ["oldest", "middle", "newest"] {
      store.setText(concern, for: .concern, of: store.startNote())
    }
    store.save()
    #expect(store.notes.map(\.firstWords) == ["newest", "middle", "oldest"])
    #expect(
      NoteStore(folder: folder).notes.map(\.firstWords) == ["newest", "middle", "oldest"])
  }

  // MARK: Saving while typing

  @Test func savedAppearsWithinASecondAndOnlyOnceTheLatestTextIsStored() async throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    #expect(store.saveState(of: id) == .waiting)
    store.setText("Head", for: .concern, of: id)
    store.save()
    #expect(store.saveState(of: id) == .saved)

    store.setText("Headaches", for: .concern, of: id)
    #expect(store.saveState(of: id) == .waiting)
    #expect(try await withinASecond { store.saveState(of: id) == .saved })
    #expect(NoteStore(folder: folder).notes.first?[.concern] == "Headaches")
  }

  @Test func theSameTextIsNotAChange() {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Headaches", for: .concern, of: id)
    store.save()
    let changed = store.note(id).changed

    store.setText("Headaches", for: .concern, of: id)
    #expect(store.saveState(of: id) == .saved)
    #expect(store.note(id).changed == changed)
  }

  // MARK: Failed saves

  @Test func aFailedSaveKeepsTheLatestTextUntilItCanBeStored() throws {
    try Data().write(to: folder)  // A file in place of the folder blocks every save.
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Head", for: .concern, of: id)
    store.save()
    #expect(store.saveState(of: id) == .failed)

    store.setText("Headaches", for: .concern, of: id)
    #expect(store.saveState(of: id) == .failed)
    #expect(store.note(id)[.concern] == "Headaches")

    try FileManager.default.removeItem(at: folder)
    store.save()
    #expect(store.saveState(of: id) == .saved)
    #expect(NoteStore(folder: folder).notes.first?[.concern] == "Headaches")
  }

  @Test func aFailedSaveIsTriedAgainAfterTheNextChange() async throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    let failed = store.startNote()
    store.setText("First", for: .concern, of: failed)
    store.save()
    try FileManager.default.removeItem(at: folder)

    store.setText("Second", for: .concern, of: store.startNote())
    #expect(try await withinASecond { store.saveState(of: failed) == .saved })
    #expect(NoteStore(folder: folder).notes.map(\.firstWords) == ["Second", "First"])
  }

  // MARK: Blank notes

  @Test func aNewNoteLeftBlankIsNotKept() {
    let store = NoteStore(folder: folder)
    let untouched = store.startNote()
    store.setText(" \n", for: .concern, of: untouched)
    store.save()
    #expect(store.saveState(of: untouched) == .waiting)
    store.discardBlankNewNotes()
    #expect(store.notes.isEmpty)

    let erased = store.startNote()
    store.setText("Oops", for: .concern, of: erased)
    store.save()
    #expect(NoteStore(folder: folder).notes.map(\.id) == [erased])
    store.setText("", for: .concern, of: erased)
    store.save()
    #expect(store.saveState(of: erased) == .waiting)
    #expect(NoteStore(folder: folder).notes.isEmpty)
    store.discardBlankNewNotes()
    #expect(store.notes.isEmpty)
  }

  @Test func aNewNoteErasedJustBeforeLeavingIsNotKept() {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Oops", for: .concern, of: id)
    store.save()
    store.setText("", for: .concern, of: id)
    store.discardBlankNewNotes()
    #expect(store.notes.isEmpty)
    #expect(NoteStore(folder: folder).notes.isEmpty)
  }

  @Test func newNotesLeftBlankWhileStorageFailsAreNotStoredLater() throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    _ = store.startNote()
    store.discardBlankNewNotes()
    _ = store.startNote()
    store.discardBlankNewNotes()
    try FileManager.default.removeItem(at: folder)
    store.save()
    #expect(NoteStore(folder: folder).notes.isEmpty)
  }

  @Test func aNoteThatIsEmptiedLaterStays() {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.save()
    store.discardBlankNewNotes()

    store.setText("", for: .concern, of: id)
    store.save()
    store.discardBlankNewNotes()
    #expect(store.saveState(of: id) == .saved)
    #expect(NoteStore(folder: folder).notes.map(\.firstWords) == ["No text"])
  }

  @Test func aNoteThatIsEmptiedBeforeItCouldBeStoredStays() throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.save()
    store.discardBlankNewNotes()
    try FileManager.default.removeItem(at: folder)

    store.setText("", for: .concern, of: id)
    store.save()
    #expect(store.saveState(of: id) == .saved)
    #expect(NoteStore(folder: folder).notes.map(\.firstWords) == ["No text"])
  }

  // MARK: Stored files

  @Test func aNoteStoredByTheFirstBuildCanStillBeRead() throws {
    // This is how notes are stored on the phone, so do not change it to suit the code.
    let stored = """
      {"version":1,"note":{"id":"0F5B9C64-3E1C-4C39-9E0B-6A7B8C9D0E1F",
      "created":820000000.5,"changed":820000100.25,"texts":{"concern":"Knee pain",
      "happening":"Since May","tried":"Rest","questions":"Any tests?","outcome":"A plan"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(stored.utf8).write(
      to: folder.appending(path: "0F5B9C64-3E1C-4C39-9E0B-6A7B8C9D0E1F.json"))

    let note = try #require(NoteStore(folder: folder).notes.first)
    #expect(note.id == UUID(uuidString: "0F5B9C64-3E1C-4C39-9E0B-6A7B8C9D0E1F"))
    #expect(note.created == Date(timeIntervalSinceReferenceDate: 820_000_000.5))
    #expect(note.changed == Date(timeIntervalSinceReferenceDate: 820_000_100.25))
    #expect(
      NoteSection.allCases.map { note[$0] }
        == ["Knee pain", "Since May", "Rest", "Any tests?", "A plan"])
  }

  @Test func unreadableFilesAreReportedAndNeverChanged() throws {
    let store = NoteStore(folder: folder)
    store.setText("Knee pain", for: .concern, of: store.startNote())
    store.save()
    #expect(!NoteStore(folder: folder).hasUnreadableNotes)

    let broken = folder.appending(path: "\(UUID().uuidString).json")
    try Data("not a note".utf8).write(to: broken)
    let newerID = UUID().uuidString
    let newer = folder.appending(path: "\(newerID).json")
    let stored = try #require(try storedFiles().first { $0 != broken })
    let newerText = try String(contentsOf: stored, encoding: .utf8)
      .replacing(stored.deletingPathExtension().lastPathComponent, with: newerID)
      .replacing("\"version\":1", with: "\"version\":2")
    try Data(newerText.utf8).write(to: newer)

    let reopened = NoteStore(folder: folder)
    #expect(reopened.hasUnreadableNotes)
    #expect(reopened.notes.map(\.firstWords) == ["Knee pain"])
    reopened.setText("Asthma review", for: .concern, of: reopened.startNote())
    reopened.save()
    #expect(try String(contentsOf: broken, encoding: .utf8) == "not a note")
    #expect(try String(contentsOf: newer, encoding: .utf8) == newerText)
  }

  @Test func aFileWithTheNameOfAnotherNoteIsReportedAndNotUsed() throws {
    let store = NoteStore(folder: folder)
    store.setText("Knee pain", for: .concern, of: store.startNote())
    store.save()
    let stored = try #require(try storedFiles().first)
    try FileManager.default.copyItem(
      at: stored, to: folder.appending(path: "\(UUID().uuidString).json"))

    let reopened = NoteStore(folder: folder)
    #expect(reopened.hasUnreadableNotes)
    #expect(reopened.notes.map(\.firstWords) == ["Knee pain"])
  }

  @Test func aFolderThatCannotBeReadIsReported() throws {
    #expect(!NoteStore(folder: folder).hasUnreadableNotes)
    try FileManager.default.createDirectory(
      at: folder.appending(path: "Notes"), withIntermediateDirectories: true)
    try FileManager.default.setAttributes([.posixPermissions: 0], ofItemAtPath: folder.path)
    #expect(NoteStore(folder: folder.appending(path: "Notes")).hasUnreadableNotes)
    try FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
  }

  @Test func storedFilesAreIncludedInBackups() throws {
    let store = NoteStore(folder: folder)
    store.setText("Knee pain", for: .concern, of: store.startNote())
    store.save()
    for url in try [folder] + storedFiles() {
      let values = try url.resourceValues(forKeys: [.isExcludedFromBackupKey])
      #expect(values.isExcludedFromBackup == false)
    }
  }

  private func storedFiles() throws -> [URL] {
    try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
  }
}
