import Foundation
import Testing

@testable import TenMinutes

struct NoteGroupTests {
  @Test func theListHasThreeSortedGroups() throws {
    let notes =
      [
        note("Back pain"),
        note("Headaches", Appointment(year: 2027, month: 1, day: 7, hour: 10, minute: 30)),
        note("Asthma", Appointment(year: 2026, month: 9, day: 3, hour: 14, minute: 0)),
        note("Blood test", Appointment(year: 2027, month: 1, day: 7, hour: 9, minute: 45)),
        note("Knee pain", Appointment(year: 2026, month: 11, day: 12, hour: 9, minute: 20)),
        note("Mole"),
        note("Flu jab", Appointment(year: 2026, month: 11, day: 12, hour: 9, minute: 5)),
        note("Eye test", Appointment(year: 2027, month: 1, day: 2, hour: 16, minute: 0)),
      ].reversed() as [Note]  // The store keeps the newest note first.
    let groups = NoteGroup.groups(of: notes, now: try date("2027-01-01T15:00:00Z"), in: .gmt)
    #expect(groups.map(\.title) == ["Upcoming", "No date yet", "Past"])
    #expect(
      groups.map { $0.notes.map(\.firstWords) } == [
        ["Eye test", "Blood test", "Headaches"], ["Mole", "Back pain"],
        ["Knee pain", "Flu jab", "Asthma"],
      ])
  }

  @Test func anEmptyGroupIsLeftOut() throws {
    let groups = NoteGroup.groups(of: [note("Mole")], now: .now, in: .gmt)
    #expect(groups.map(\.title) == ["No date yet"])
    #expect(NoteGroup.groups(of: [], now: .now, in: .gmt).isEmpty)
  }

  @Test(arguments: [
    ("2026-01-07T12:00:00Z", "Europe/London", "in 365 days"),
    ("2027-01-05T23:59:59Z", "Europe/London", "in 2 days"),
    ("2027-01-06T00:00:00Z", "Europe/London", "tomorrow"),
    ("2027-01-06T23:59:59Z", "Europe/London", "tomorrow"),
    ("2027-01-07T00:00:00Z", "Europe/London", "today"),
    ("2027-01-07T23:59:59Z", "Europe/London", "today"),
    ("2027-01-08T00:00:00Z", "Europe/London", nil),
    ("2027-01-06T14:59:59Z", "Asia/Tokyo", "tomorrow"),
    ("2027-01-06T15:00:00Z", "Asia/Tokyo", "today"),
    ("2027-01-07T15:00:00Z", "Asia/Tokyo", nil),
    ("2027-01-07T04:59:59Z", "America/New_York", "tomorrow"),
    ("2027-01-08T04:59:59Z", "America/New_York", "today"),
    ("2027-01-08T05:00:00Z", "America/New_York", nil),
  ])
  func anAppointmentIsUpcomingUntilItsDayEnds(now: String, zone: String, distance: String?) throws {
    try check(
      Appointment(year: 2027, month: 1, day: 7, hour: 10, minute: 30), at: now, in: zone,
      is: distance)
  }

  /// In London, the clocks go forward on 28 March 2027 and back on 31 October 2027.
  @Test(arguments: [
    (
      "2027-03-28T00:30:00Z", Appointment(year: 2027, month: 3, day: 29, hour: 0, minute: 0),
      "tomorrow"
    ),
    (
      "2027-03-18T12:00:00Z", Appointment(year: 2027, month: 3, day: 29, hour: 0, minute: 0),
      "in 11 days"
    ),
    (
      "2027-10-30T23:00:00Z", Appointment(year: 2027, month: 10, day: 31, hour: 23, minute: 59),
      "today"
    ),
    (
      "2027-10-30T23:00:00Z", Appointment(year: 2027, month: 11, day: 1, hour: 23, minute: 59),
      "tomorrow"
    ),
  ])
  func daysAreCountedRightWhenTheClocksChange(
    now: String, appointment: Appointment, distance: String
  ) throws {
    try check(appointment, at: now, in: "Europe/London", is: distance)
  }

  private func check(
    _ appointment: Appointment, at now: String, in zone: String, is distance: String?
  ) throws {
    let now = try date(now)
    let zone = try #require(TimeZone(identifier: zone))
    #expect(appointment.distance(from: now, in: zone) == distance)
    let groups = NoteGroup.groups(of: [note("Mole", appointment)], now: now, in: zone)
    #expect(groups.map(\.title) == [distance == nil ? "Past" : "Upcoming"])
  }

  private func note(_ concern: String, _ appointment: Appointment? = nil) -> Note {
    var note = Note()
    note[.concern] = concern
    note.appointment = appointment
    return note
  }

  private func date(_ text: String) throws -> Date {
    try Date(text, strategy: .iso8601)
  }
}
