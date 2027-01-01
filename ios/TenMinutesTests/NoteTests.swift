import Foundation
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
    note[.agreed] = "Blood test on Monday"
    note[.outcome] = "A plan"
    note[.concern] = "  Headaches 🌙\n"
    note[.happening] = " \n"
    note[.questions] = "Do I need tests?"
    note.setTicked(true, "Do I need tests?")
    var details = Note()
    details[.allergies] = "Penicillin\n(rash)"
    details[.medicines] = "Ramipril 5 mg"
    details[.conditions] = "Asthma"
    #expect(
      note.shareText(details: details) == """
        \(note.date)

        My main concern today
          Headaches 🌙


        Questions I want to ask
        Do I need tests?

        What I'd like to leave with
        A plan

        What was agreed
        Blood test on Monday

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

  @Test func aNoteShowsItsAppointmentOrTheDayItWasStarted() throws {
    let noon = DateComponents(calendar: .current, year: 2026, month: 12, day: 26, hour: 12).date!
    let stored = """
      {"id":"\(UUID())","created":\(noon.timeIntervalSinceReferenceDate),"changed":0,
      "texts":{"concern":"Knee pain"}}
      """
    var note = try JSONDecoder().decode(Note.self, from: Data(stored.utf8))
    #expect(note.date == "Started 26 Dec 2026")
    #expect(note.shareText(details: Note()).hasPrefix("Started 26 Dec 2026\n\nMy main concern"))

    note.appointment = Appointment(year: 2027, month: 1, day: 7, hour: 9, minute: 5)
    #expect(note.date == "7 Jan 2027, 09:05")
    #expect(note.shareText(details: Note()).hasPrefix("7 Jan 2027, 09:05\n\nMy main concern"))
  }

  @Test(arguments: [
    ("2027-01-07T14:00:00Z", Appointment(year: 2027, month: 1, day: 7, hour: 15, minute: 0)),
    ("2027-01-07T14:01:00Z", Appointment(year: 2027, month: 1, day: 7, hour: 15, minute: 0)),
    ("2027-01-31T23:15:00Z", Appointment(year: 2027, month: 2, day: 1, hour: 0, minute: 0)),
  ])
  func anAppointmentStartsAtTheNextFullHour(now: String, expected: Appointment) throws {
    #expect(Appointment.next(after: try date(now), in: .gmt) == expected)
  }

  @Test(arguments: ["Europe/London", "Europe/Rome", "America/New_York", "Asia/Tokyo"])
  func anAppointmentStaysAsEnteredInEveryTimeZone(zone: String) throws {
    // London has no 01:30 on this day, because the clocks go forward at 01:00.
    let appointment = Appointment(year: 2027, month: 3, day: 28, hour: 1, minute: 30)
    let zone = try #require(TimeZone(identifier: zone))
    for now in try [date("2027-03-28T00:30:00Z"), date("2027-07-01T23:30:00Z")] {
      let calendar = Calendar.withoutClockChanges(now: now, in: zone)
      #expect(Appointment(appointment.date(in: calendar), in: calendar) == appointment)
      var phone = Calendar(identifier: .gregorian)
      phone.timeZone = zone
      #expect(calendar.component(.day, from: now) == phone.component(.day, from: now))
      #expect(calendar.firstWeekday == 2)
    }
    #expect(appointment.text == "28 Mar 2027, 01:30")
  }

  // MARK: Questions

  @Test func everyLineOfTheQuestionsIsAQuestionExactlyAsWritten() {
    var note = Note()
    note[.questions] = "  Is it the tablets? \n\n- Do I need tests?\r\nWhen?\u{2028}"
    #expect(note.questions == ["  Is it the tablets? ", "", "- Do I need tests?", "When?", ""])
  }

  @Test(arguments: [
    "Do I need tests?\nWhen should I come back?\nIs it the tablets?",
    "Is it the new tablets?\n\nDo I need tests?\nWhen?\nIs it serious?",
    "Do I need tests?",
    "Do I need tests?\nDo I need tests?",
  ])
  func aTickStaysWithItsQuestionWhenOtherLinesChange(text: String) {
    var note = Note()
    note[.questions] = "Is it the tablets?\nDo I need tests?\nWhen should I come back?"
    note.setTicked(true, "Do I need tests?")
    note[.questions] = text
    note[.concern] = "Headaches"
    #expect(Set(note.questions.filter(note.isTicked)) == ["Do I need tests?"])
  }

  @Test(arguments: [
    "Is it the tablets?\nDo I need blood tests?",
    "Is it the tablets?\nDo I need\ntests?",
    "Is it the tablets? Do I need tests?",
    "Is it the tablets?",
    "",
  ])
  func aTickIsGoneForGoodWhenItsQuestionIsChangedOrDeleted(text: String) {
    let original = "Is it the tablets?\nDo I need tests?"
    var note = Note()
    note[.questions] = original
    note.setTicked(true, "Do I need tests?")
    for text in [text, original] {
      note[.questions] = text
      #expect(!note.questions.contains(where: note.isTicked))
    }
  }

  @Test func theSameQuestionTwiceIsTickedTogether() {
    var note = Note()
    note[.questions] = "Is it the tablets?\nDo I need tests?\nIs it the tablets?"
    note.setTicked(true, "Is it the tablets?")
    #expect(note.questions.map(note.isTicked) == [true, false, true])
    note[.questions] = "Do I need tests?\nIs it the tablets?"
    #expect(note.questions.map(note.isTicked) == [false, true])
    note[.questions] = "Is it the tablets?\nIs it the tablets?"
    #expect(note.questions.map(note.isTicked) == [true, true])
    note.setTicked(false, "Is it the tablets?")
    #expect(note.questions.map(note.isTicked) == [false, false])
  }

  private func date(_ text: String) throws -> Date {
    try Date(text, strategy: .iso8601)
  }
}
