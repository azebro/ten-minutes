import Foundation

/// When the appointment is, as the person entered it. It has no time zone, so that 10:30 stays
/// 10:30 wherever the phone is.
struct Appointment: Codable, Equatable {
  var year, month, day, hour, minute: Int
}

extension Appointment {
  init(_ date: Date, in calendar: Calendar) {
    let parts = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: date)
    self.init(
      year: parts.year!, month: parts.month!, day: parts.day!, hour: parts.hour!,
      minute: parts.minute!)
  }

  /// The next full hour, for the person to start from.
  static func next(after now: Date = .now, in zone: TimeZone) -> Self {
    let calendar = Calendar.withoutClockChanges(now: now, in: zone)
    let fullHour = DateComponents(minute: 0)
    return Self(
      calendar.nextDate(after: now, matching: fullHour, matchingPolicy: .nextTime)!, in: calendar)
  }

  /// Whether there is such a day and time. A damaged file could hold any numbers.
  var exists: Bool {
    let calendar = Calendar.withoutClockChanges(in: .gmt)
    return calendar.date(from: parts).map { Self($0, in: calendar) } == self
  }

  func date(in calendar: Calendar) -> Date {
    calendar.date(from: parts)!
  }

  private var parts: DateComponents {
    DateComponents(year: year, month: month, day: day, hour: hour, minute: minute)
  }

  /// As in "7 Jan 2027, 10:30".
  var text: String {
    let day = date(in: .withoutClockChanges(in: .gmt)).day(in: .gmt)
    return day + String(format: ", %02d:%02d", hour, minute)
  }
}

extension Calendar {
  /// Keeps the current offset of the time zone all year. So it has every clock time, also one
  /// that a change to summer time skips, and its "today" is right.
  static func withoutClockChanges(now: Date = .now, in zone: TimeZone) -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.locale = .british  // The week starts on Monday.
    calendar.timeZone = TimeZone(secondsFromGMT: zone.secondsFromGMT(for: now))!
    return calendar
  }
}

extension Locale {
  /// The language of the app, whatever the phone is set to.
  static let british = Locale(identifier: "en_GB")
}

extension Date {
  /// As in "7 Jan 2027".
  func day(in zone: TimeZone) -> String {
    formatted(
      FormatStyle(
        locale: .british, calendar: Calendar(identifier: .gregorian), timeZone: zone
      ).day().month().year())
  }
}
