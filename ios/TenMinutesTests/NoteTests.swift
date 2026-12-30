import Testing

@testable import TenMinutes

struct NoteTests {
  @Test func firstWordsComeFromTheMainConcernOnOneLine() {
    var note = Note()
    note[.happening] = "Since Monday"
    note[.concern] = "\n  Headaches that\nwake me  at night "
    #expect(note.firstWords == "Headaches that wake me at night")
  }

  @Test func firstWordsSkipBlankSections() {
    var note = Note()
    note[.concern] = " \n\t"
    note[.tried] = "Paracetamol"
    note[.questions] = "Is it safe?"
    #expect(note.firstWords == "Paracetamol")
  }

  @Test func aNoteWithOnlySpacesAndLineBreaksHasNoText() {
    var note = Note()
    note[.outcome] = " \n "
    #expect(note.isBlank)
    #expect(note.firstWords == "No text")
  }
}
