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

  // MARK: Copying and deleting

  @Test func aCopyIsANewNoteWithTheLatestText() throws {
    let store = NoteStore(folder: folder)
    let original = store.startNote()
    for section in NoteSection.appointment {
      store.setText("\(section) 🌙\n", for: section, of: original)
    }
    store.save()
    let stored = try Data(contentsOf: file(of: original))
    store.setText("Not saved yet", for: .concern, of: original)

    let copy = try store.copy(original)
    #expect(store.notes.map(\.id) == [copy, original])
    #expect(store.note(copy).created > store.note(original).created)
    #expect(store.saveState(of: copy) == .saved)
    #expect(try Data(contentsOf: file(of: original)) == stored)
    let reopened = NoteStore(folder: folder).note(copy)
    #expect(
      NoteSection.appointment.map { reopened[$0] } == [
        "Not saved yet", "happening 🌙\n", "tried 🌙\n", "questions 🌙\n", "outcome 🌙\n",
        "",  // What was agreed belongs to the other appointment.
      ])
  }

  @Test func aCopyThatIsEmptiedAndLeftIsNotKept() throws {
    let store = NoteStore(folder: folder)
    let original = store.startNote()
    store.setText("Knee pain", for: .concern, of: original)
    store.save()
    store.discardBlankNewNotes()

    store.setText("", for: .concern, of: try store.copy(original))
    store.discardBlankNewNotes()
    #expect(store.notes.map(\.id) == [original])
    #expect(NoteStore(folder: folder).notes.map(\.id) == [original])
  }

  @Test func aCopyOfANoteWithoutTextIsNotKeptIfTheAppEnds() throws {
    let store = NoteStore(folder: folder)
    let original = store.startNote()
    store.setText("Knee pain", for: .concern, of: original)
    store.save()
    store.discardBlankNewNotes()
    store.setText("", for: .concern, of: original)
    store.save()

    let copy = try store.copy(original)
    store.save()
    #expect(store.notes.map(\.id) == [copy, original])
    #expect(store.saveState(of: copy) == .waiting)
    #expect(NoteStore(folder: folder).notes.map(\.id) == [original])
  }

  @Test func aDeletedNoteIsGoneAndNothingElseIs() throws {
    let store = NoteStore(folder: folder)
    let kept = store.startNote()
    store.setText("Asthma review", for: .concern, of: kept)
    store.setText("Sertraline 50 mg", for: .medicines, of: store.details.id)
    let deleted = store.startNote()
    store.setText("Knee pain", for: .concern, of: deleted)
    store.save()

    store.setText("Knee pain on the stairs", for: .concern, of: deleted)
    try store.delete(deleted)
    store.save()  // The change that was waiting must not bring the note back.
    #expect(store.notes.map(\.id) == [kept])
    #expect(try storedFiles().count == 2)
    let reopened = NoteStore(folder: folder)
    #expect(reopened.notes.map(\.firstWords) == ["Asthma review"])
    #expect(reopened.details[.medicines] == "Sertraline 50 mg")
  }

  @Test func aFailedCopyOrDeletionChangesNothing() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.save()
    try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
    defer {
      try? FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
    }

    #expect(throws: (any Error).self) { try store.copy(id) }
    #expect(throws: (any Error).self) { try store.delete(id) }
    #expect(store.notes.map(\.id) == [id])
    #expect(try storedFiles().count == 1)
    #expect(NoteStore(folder: folder).notes.map(\.firstWords) == ["Knee pain"])
  }

  // MARK: Appointments

  private let appointment = Appointment(year: 2027, month: 1, day: 7, hour: 10, minute: 30)

  @Test func anAppointmentIsStoredAtOnceWithoutATimeZone() throws {
    let id = UUID()
    let fromVersion1 = """
      {"version":1,"note":{"id":"\(id)","created":0,"changed":0,"texts":{"concern":"Knee pain"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(fromVersion1.utf8).write(to: file(of: id))

    let store = NoteStore(folder: folder)
    store.setAppointment(appointment, of: id)
    let changed = store.note(id).changed
    store.setAppointment(appointment, of: id)
    #expect(store.note(id).changed == changed)
    store.setText("Knee pain on the stairs", for: .concern, of: id)  // Still being typed.
    #expect(NoteStore(folder: folder).note(id).appointment == appointment)
    let stored = try JSONSerialization.jsonObject(with: Data(contentsOf: file(of: id)))
    let content = try #require(stored as? [String: Any])
    #expect(content["version"] as? Int == 2)
    #expect(
      (content["note"] as? [String: Any])?["appointment"] as? [String: Int]
        == ["year": 2027, "month": 1, "day": 7, "hour": 10, "minute": 30])
  }

  @Test func anAppointmentThatCannotBeStoredIsKeptUntilItCan() throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setAppointment(appointment, of: id)
    #expect(store.saveState(of: id) == .failed)
    #expect(store.note(id).appointment == appointment)

    try FileManager.default.removeItem(at: folder)
    store.save()
    #expect(store.saveState(of: id) == .saved)
    #expect(NoteStore(folder: folder).note(id).appointment == appointment)
  }

  @Test func aNewNoteWithOnlyAnAppointmentIsKeptUntilItIsRemoved() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setAppointment(appointment, of: id)
    store.setAppointment(nil, of: id)
    #expect(try storedFiles().isEmpty)
    store.setAppointment(appointment, of: id)
    store.discardBlankNewNotes()
    #expect(store.notes.map(\.firstWords) == ["No text"])
    #expect(NoteStore(folder: folder).notes.map(\.id) == [id])
  }

  @Test func aCopyStartsWithoutTheAppointment() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.setAppointment(appointment, of: id)
    let copy = try store.copy(id)
    let reopened = NoteStore(folder: folder)
    #expect(reopened.note(copy)[.concern] == "Knee pain")
    #expect(reopened.note(copy).appointment == nil)
    #expect(reopened.note(id).appointment == appointment)
  }

  // MARK: Ticks

  @Test func aTickIsStoredAtOnce() throws {
    let id = UUID()
    let fromVersion1 = """
      {"version":1,"note":{"id":"\(id)","created":0,"changed":0,"texts":{"questions":"Tests?"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(fromVersion1.utf8).write(to: file(of: id))

    let store = NoteStore(folder: folder)
    for isTicked in [true, false] {
      store.setTicked(isTicked, "Tests?", of: id)
      let changed = store.note(id).changed
      store.setTicked(isTicked, "Tests?", of: id)
      #expect(store.note(id).changed == changed)
      #expect(store.saveState(of: id) == .saved)
      store.setText("Knee pain, \(isTicked)", for: .concern, of: id)  // Still being typed.
      #expect(NoteStore(folder: folder).note(id).isTicked("Tests?") == isTicked)
      // Version 1.0 would drop the tick, so it must refuse the file.
      #expect(try String(contentsOf: file(of: id), encoding: .utf8).contains("\"version\":2"))
    }
  }

  @Test func aTickIsGoneForGoodEvenWhileThePersonKeepsTyping() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Any tests?", for: .questions, of: id)
    store.setTicked(true, "Any tests?", of: id)
    store.setText("Any blood tests?", for: .questions, of: id)
    store.setText("Any tests?", for: .questions, of: id)  // Still being typed.
    #expect(!NoteStore(folder: folder).note(id).isTicked("Any tests?"))
  }

  @Test func aTickThatCannotBeStoredIsKeptUntilItCan() throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Tests?", for: .questions, of: id)
    store.setTicked(true, "Tests?", of: id)
    #expect(store.saveState(of: id) == .failed)
    #expect(store.note(id).isTicked("Tests?"))

    try FileManager.default.removeItem(at: folder)
    store.save()
    #expect(store.saveState(of: id) == .saved)
    #expect(NoteStore(folder: folder).note(id).isTicked("Tests?"))
  }

  @Test func aCopyStartsWithoutTicks() throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Tests?", for: .questions, of: id)
    store.setTicked(true, "Tests?", of: id)
    let copy = try store.copy(id)
    let reopened = NoteStore(folder: folder)
    #expect(reopened.note(copy).questions == ["Tests?"])
    #expect(!reopened.note(copy).isTicked("Tests?"))
    #expect(reopened.note(id).isTicked("Tests?"))
  }

  // MARK: My details

  @Test func detailsAreReadBackExactlyAndAreNotListed() {
    let store = NoteStore(folder: folder)
    let medicines = "  Sertraline 50 mg\r\ne\u{301} 👩🏽‍⚕️ \n"
    store.setText(medicines, for: .medicines, of: store.details.id)
    store.setText("Penicillin (rash)", for: .allergies, of: store.details.id)
    store.save()
    #expect(store.saveState(of: store.details.id) == .saved)
    #expect(store.notes.isEmpty)

    let reopened = NoteStore(folder: folder)
    #expect(reopened.details.id == store.details.id)
    #expect(Array(reopened.details[.medicines].unicodeScalars) == Array(medicines.unicodeScalars))
    #expect(reopened.details[.allergies] == "Penicillin (rash)")
    #expect(reopened.notes.isEmpty)
    #expect(!reopened.hasUnreadableNotes)
  }

  @Test func detailsThatWereNeverWrittenAreNotStored() throws {
    let store = NoteStore(folder: folder)
    store.setText("Knee pain", for: .concern, of: store.startNote())
    store.save()
    store.discardBlankNewNotes()
    store.save()
    #expect(store.saveState(of: store.details.id) == .waiting)
    #expect(try storedFiles().count == 1)
  }

  @Test func emptiedDetailsStayEmpty() {
    let store = NoteStore(folder: folder)
    store.setText("Sertraline 50 mg", for: .medicines, of: store.details.id)
    store.save()
    store.discardBlankNewNotes()
    store.setText("", for: .medicines, of: store.details.id)
    store.save()
    #expect(store.saveState(of: store.details.id) == .saved)
    #expect(NoteStore(folder: folder).details.isBlank)
  }

  @Test func aFailedSaveOfTheDetailsKeepsThemUntilTheyCanBeStored() throws {
    try Data().write(to: folder)
    let store = NoteStore(folder: folder)
    store.setText("Sertraline 50 mg", for: .medicines, of: store.details.id)
    store.save()
    #expect(store.saveState(of: store.details.id) == .failed)
    #expect(store.details[.medicines] == "Sertraline 50 mg")

    try FileManager.default.removeItem(at: folder)
    store.save()
    #expect(store.saveState(of: store.details.id) == .saved)
    #expect(NoteStore(folder: folder).details[.medicines] == "Sertraline 50 mg")
  }

  @Test func unreadableDetailsAreReportedAndNeverChanged() throws {
    let store = NoteStore(folder: folder)
    store.setText("Sertraline 50 mg", for: .medicines, of: store.details.id)
    store.save()
    let file = try #require(try storedFiles().first)
    let newer = try String(contentsOf: file, encoding: .utf8)
      .replacing("\"version\":2", with: "\"version\":3")
    try Data(newer.utf8).write(to: file)

    let reopened = NoteStore(folder: folder)
    #expect(reopened.hasUnreadableNotes)
    #expect(reopened.details.isBlank)
    reopened.setText("Salbutamol inhaler", for: .medicines, of: reopened.details.id)
    reopened.save()
    #expect(try String(contentsOf: file, encoding: .utf8) == newer)
    #expect(NoteStore(folder: folder).details[.medicines] == "Salbutamol inhaler")
  }

  @Test func theDetailsThatWereChangedLastCountEvenIfTheClockIsPutBack() throws {
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let tomorrow = Date.now.timeIntervalSinceReferenceDate + 86_400
    // Files are listed in no particular order, so a few would not prove much.
    for change in 1...20 {
      let id = UUID().uuidString
      let stored = """
        {"version":1,"details":{"id":"\(id)","created":0,"changed":\(tomorrow + Double(change)),
        "texts":{"medicines":"Change \(change)"}}}
        """
      try Data(stored.utf8).write(to: folder.appending(path: "\(id).json"))
    }
    let store = NoteStore(folder: folder)
    #expect(store.details[.medicines] == "Change 20")
    store.setText("Latest change", for: .medicines, of: store.details.id)
    store.save()
    #expect(NoteStore(folder: folder).details[.medicines] == "Latest change")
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
      NoteSection.appointment.map { note[$0] }
        == ["Knee pain", "Since May", "Rest", "Any tests?", "A plan", ""])
  }

  @Test func detailsStoredByTheSecondBuildCanStillBeRead() throws {
    // This is how My details are stored on the phone, so do not change it to suit the code.
    let stored = """
      {"version":1,"details":{"id":"7C1D2E3F-4A5B-4C6D-8E7F-9A0B1C2D3E4F",
      "created":820000000.5,"changed":820000100.25,"texts":{"medicines":"Sertraline 50 mg",
      "allergies":"Penicillin (rash)"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(stored.utf8).write(
      to: folder.appending(path: "7C1D2E3F-4A5B-4C6D-8E7F-9A0B1C2D3E4F.json"))

    let details = NoteStore(folder: folder).details
    #expect(details.id == UUID(uuidString: "7C1D2E3F-4A5B-4C6D-8E7F-9A0B1C2D3E4F"))
    #expect(details.created == Date(timeIntervalSinceReferenceDate: 820_000_000.5))
    #expect(details.changed == Date(timeIntervalSinceReferenceDate: 820_000_100.25))
    #expect(
      NoteSection.details.map { details[$0] } == ["", "Sertraline 50 mg", "Penicillin (rash)"])
  }

  @Test func filesStoredByVersion2CanStillBeRead() throws {
    // This is how 2.0 stores them on the phone, so do not change it to suit the code.
    let storedNote = """
      {"version":2,"note":{"id":"3C1D5A52-8E0B-4D0A-9C55-2B7E1F0A6D3C",
      "created":820000000.5,"changed":820000100.25,
      "appointment":{"year":2027,"month":1,"day":7,"hour":10,"minute":30},
      "ticks":["Any tests?"],"texts":{"concern":"Knee pain","happening":"Since May",
      "tried":"Rest","questions":"Any tests?\\nWhen?","outcome":"A plan","agreed":"Back in May"}}}
      """
    let storedDetails = """
      {"version":2,"details":{"id":"8A2F6B17-5D3E-4C9A-B1E0-7F4D2C6A9E58",
      "created":820000000.5,"changed":820000200.25,"texts":{"conditions":"Asthma",
      "medicines":"Sertraline 50 mg","allergies":"Penicillin (rash)"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(storedNote.utf8).write(
      to: folder.appending(path: "3C1D5A52-8E0B-4D0A-9C55-2B7E1F0A6D3C.json"))
    try Data(storedDetails.utf8).write(
      to: folder.appending(path: "8A2F6B17-5D3E-4C9A-B1E0-7F4D2C6A9E58.json"))

    let store = NoteStore(folder: folder)
    let note = try #require(store.notes.first)
    #expect(note.id == UUID(uuidString: "3C1D5A52-8E0B-4D0A-9C55-2B7E1F0A6D3C"))
    #expect(note.created == Date(timeIntervalSinceReferenceDate: 820_000_000.5))
    #expect(note.changed == Date(timeIntervalSinceReferenceDate: 820_000_100.25))
    #expect(note.appointment == appointment)
    #expect(note.questions.map(note.isTicked) == [true, false])
    #expect(
      NoteSection.appointment.map { note[$0] }
        == ["Knee pain", "Since May", "Rest", "Any tests?\nWhen?", "A plan", "Back in May"])

    let details = store.details
    #expect(details.id == UUID(uuidString: "8A2F6B17-5D3E-4C9A-B1E0-7F4D2C6A9E58"))
    #expect(details.created == Date(timeIntervalSinceReferenceDate: 820_000_000.5))
    #expect(details.changed == Date(timeIntervalSinceReferenceDate: 820_000_200.25))
    #expect(
      NoteSection.details.map { details[$0] }
        == ["Asthma", "Sertraline 50 mg", "Penicillin (rash)"])
  }

  @Test func filesFromVersion1StayAsTheyAreUntilTheirTextChanges() throws {
    let noteID = UUID()
    let note = """
      {"version":1,"note":{"id":"\(noteID)","created":0,"changed":0,
      "texts":{"concern":"Knee pain"}}}
      """
    let detailsID = UUID()
    let details = """
      {"version":1,"details":{"id":"\(detailsID)","created":0,"changed":0,
      "texts":{"allergies":"Penicillin"}}}
      """
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data(note.utf8).write(to: file(of: noteID))
    try Data(details.utf8).write(to: file(of: detailsID))

    let store = NoteStore(folder: folder)
    store.save()
    #expect(!store.hasUnreadableNotes)
    #expect(try String(contentsOf: file(of: noteID), encoding: .utf8) == note)
    #expect(try String(contentsOf: file(of: detailsID), encoding: .utf8) == details)

    store.setText("Asthma", for: .conditions, of: detailsID)
    store.save()
    #expect(try String(contentsOf: file(of: noteID), encoding: .utf8) == note)
    store.setText("Knee pain on the stairs", for: .concern, of: noteID)
    store.save()
    // Version 1.0 reads only version 1. It would drop what it does not know.
    for file in try storedFiles() {
      #expect(try String(contentsOf: file, encoding: .utf8).contains("\"version\":2"))
    }
    let reopened = NoteStore(folder: folder)
    #expect(!reopened.hasUnreadableNotes)
    #expect(reopened.note(noteID)[.concern] == "Knee pain on the stairs")
    #expect(NoteSection.details.map { reopened.details[$0] } == ["Asthma", "", "Penicillin"])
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
      .replacing("\"version\":2", with: "\"version\":3")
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

  @Test func aFileWithANoteAndDetailsIsReportedAndNotUsed() throws {
    let id = UUID().uuidString
    let note = "{\"id\":\"\(id)\",\"created\":0,\"changed\":0,\"texts\":{}}"
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try Data("{\"version\":1,\"note\":\(note),\"details\":\(note)}".utf8)
      .write(to: folder.appending(path: "\(id).json"))

    let store = NoteStore(folder: folder)
    #expect(store.hasUnreadableNotes)
    #expect(store.notes.isEmpty)
    #expect(store.details.id.uuidString != id)
  }

  @Test(arguments: [
    Appointment(year: 2027, month: 2, day: 31, hour: 10, minute: 30),
    Appointment(year: 2027, month: 1, day: 7, hour: 24, minute: 0),
    Appointment(year: 2027, month: 1, day: 7, hour: 10, minute: .max),
    Appointment(year: .min, month: 1, day: 7, hour: 10, minute: 30),
  ])
  func aNoteWithADateThatDoesNotExistIsReportedAndNeverChanged(date: Appointment) throws {
    let store = NoteStore(folder: folder)
    let id = store.startNote()
    store.setText("Knee pain", for: .concern, of: id)
    store.setAppointment(date, of: id)
    let damaged = try Data(contentsOf: file(of: id))

    let reopened = NoteStore(folder: folder)
    #expect(reopened.hasUnreadableNotes)
    #expect(reopened.notes.isEmpty)
    reopened.save()
    #expect(try Data(contentsOf: file(of: id)) == damaged)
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

  private func file(of id: Note.ID) -> URL {
    folder.appending(path: "\(id).json")
  }

  private func storedFiles() throws -> [URL] {
    try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
  }
}
