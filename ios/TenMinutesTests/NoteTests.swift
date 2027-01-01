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

  @Test func firstWordsAreShortEvenWithoutSpaces() {
    var note = Note()
    note[.concern] = String(repeating: "a", count: 10_000)
    #expect(note.firstWords.count == 200)
  }

  @Test func theSharedTextIsInOrderAndExactlyAsWritten() {
    var note = Note()
    note[.outcome] = "A plan"
    note[.concern] = "  Headaches 🌙\n"
    note[.happening] = " \n"
    var details = Note()
    details[.allergies] = "Penicillin\n(rash)"
    details[.medicines] = "Ramipril 5 mg"
    details[.conditions] = "Asthma"
    #expect(
      note.shareText(details: details) == """
        \(note.date)

        My main concern today
          Headaches 🌙


        What I'd like to leave with
        A plan

        My health conditions
        Asthma

        My current medicines
        Ramipril 5 mg

        My allergies
        Penicillin
        (rash)

        Patient's own notes. Not medical advice.
        """)
  }
}
