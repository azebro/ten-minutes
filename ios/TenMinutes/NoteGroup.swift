import Foundation

/// A part of the list, with its heading.
struct NoteGroup: Identifiable {
  let title: String
  let notes: [Note]
  var id: String { title }

  /// What comes next is first. Groups without notes are left out.
  static func groups(of notes: [Note], now: Date, in zone: TimeZone) -> [Self] {
    var upcoming: [Note] = []
    var undated: [Note] = []
    var past: [Note] = []
    for note in notes {
      if let appointment = note.appointment {
        if appointment.distance(from: now, in: zone) == nil {
          past.append(note)
        } else {
          upcoming.append(note)
        }
      } else {
        undated.append(note)
      }
    }
    upcoming.sort { $0.appointment! < $1.appointment! }
    past.sort { $0.appointment! > $1.appointment! }
    return [
      Self(title: "Upcoming", notes: upcoming), Self(title: "No date yet", notes: undated),
      Self(title: "Past", notes: past),
    ].filter { !$0.notes.isEmpty }
  }
}
